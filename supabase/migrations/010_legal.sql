-- =====================================================================
-- OrçaSempre — Documentos legais, aceites, fornecedor, cancelamentos,
-- pedidos (reembolso / dados pessoais), histórico de pagamentos e área administrativa.
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Precisa do 009_assinatura.sql já rodado. Pode rodar mais de uma vez.
-- Depois rode o 010_legal_seed.sql (os textos da versão 1 dos documentos).
-- Para desfazer: 010_legal_desfazer.sql
-- =====================================================================

-- 1) Administradores: quem pode abrir /admin. Ninguém entra aqui pelo app:
--    você se coloca uma vez pelo SQL Editor (veja o fim deste arquivo).
create table if not exists public.administradores (
  usuario_id uuid primary key references auth.users (id) on delete cascade,
  criado_em  timestamptz not null default now()
);

alter table public.administradores enable row level security;

drop policy if exists "administradores: ver a si mesmo" on public.administradores;
create policy "administradores: ver a si mesmo" on public.administradores
  for select to authenticated
  using (usuario_id = (select auth.uid()));

-- "Sou administrador?" (usada nas regras abaixo e pelo app).
create or replace function public.eh_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.administradores where usuario_id = auth.uid())
$$;

revoke execute on function public.eh_admin() from public;
grant execute on function public.eh_admin() to anon, authenticated, service_role;

-- 2) Quem fornece o serviço (uma linha só). Começa vazia: nada inventado.
--    Pessoa física (sem CNPJ) é permitida.
create table if not exists public.fornecedor (
  id               boolean primary key default true check (id),
  tipo_pessoa      text not null default 'fisica' check (tipo_pessoa in ('fisica', 'juridica')),
  nome_empresarial text not null default '' check (length(nome_empresarial) <= 200), -- razão social ou nome completo
  nome_fantasia    text not null default 'OrçaSempre' check (length(nome_fantasia) between 1 and 100),
  documento        text not null default '' check (documento ~ '^([0-9]{11}|[0-9A-Z]{12}[0-9]{2})?$'), -- CPF ou CNPJ, só dígitos
  endereco         text not null default '' check (length(endereco) <= 300),
  email            text not null default '' check (length(email) <= 200),
  telefone         text not null default '' check (length(telefone) <= 30),
  responsavel      text not null default '' check (length(responsavel) <= 200),
  encarregado      text not null default '' check (length(encarregado) <= 200), -- encarregado de dados (LGPD)
  atualizado_em    timestamptz not null default now(),
  atualizado_por   uuid references auth.users (id) on delete set null,
  constraint fornecedor_documento_tipo check (
    documento = ''
    or (tipo_pessoa = 'fisica' and length(documento) = 11)
    or (tipo_pessoa = 'juridica' and length(documento) = 14)
  )
);

insert into public.fornecedor (id) values (true) on conflict (id) do nothing;

alter table public.fornecedor enable row level security;

-- Informação pública: aparece nos Termos, na Privacidade e em "Sobre", até para quem não entrou.
drop policy if exists "fornecedor: todos leem" on public.fornecedor;
create policy "fornecedor: todos leem" on public.fornecedor
  for select to anon, authenticated
  using (true);

drop policy if exists "fornecedor: admin edita" on public.fornecedor;
create policy "fornecedor: admin edita" on public.fornecedor
  for update to authenticated
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));

-- 3) Documentos legais com versões. Uma versão publicada NUNCA muda nem some
--    (não há regra de editar/apagar): para mudar, publica-se uma versão nova.
create table if not exists public.documentos_legais (
  id                uuid primary key default gen_random_uuid(),
  tipo              text not null check (tipo in ('termos', 'privacidade', 'cancelamento')),
  versao            integer not null check (versao > 0),
  titulo            text not null check (length(titulo) between 1 and 120),
  conteudo          text not null check (length(conteudo) between 1 and 100000),
  resumo_mudancas   text not null default '' check (length(resumo_mudancas) <= 1000),
  exige_novo_aceite boolean not null default false, -- mudança relevante: todos aceitam de novo
  publicado_em      timestamptz not null default now(),
  publicado_por     uuid references auth.users (id) on delete set null,
  unique (tipo, versao)
);

alter table public.documentos_legais enable row level security;

drop policy if exists "documentos: todos leem" on public.documentos_legais;
create policy "documentos: todos leem" on public.documentos_legais
  for select to anon, authenticated
  using (true);

-- Publicar versão nova (só administrador). O número da versão é calculado aqui.
create or replace function public.publicar_documento(
  p_tipo text,
  p_titulo text,
  p_conteudo text,
  p_resumo text,
  p_exige_novo_aceite boolean
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_versao integer;
begin
  if not public.eh_admin() then
    raise exception 'sem_permissao';
  end if;
  if p_tipo not in ('termos', 'privacidade', 'cancelamento') then
    raise exception 'tipo_invalido';
  end if;

  -- Trava por tipo: duas publicações ao mesmo tempo não pegam o mesmo número.
  perform pg_advisory_xact_lock(hashtext('documentos_legais:' || p_tipo));
  select coalesce(max(versao), 0) + 1 into v_versao from public.documentos_legais where tipo = p_tipo;

  insert into public.documentos_legais (tipo, versao, titulo, conteudo, resumo_mudancas, exige_novo_aceite, publicado_por)
  values (p_tipo, v_versao, trim(p_titulo), p_conteudo, coalesce(trim(p_resumo), ''),
          -- Regras de cancelamento não têm aceite próprio (fazem parte dos Termos).
          coalesce(p_exige_novo_aceite, false) and p_tipo <> 'cancelamento', auth.uid());

  return v_versao;
end;
$$;

revoke execute on function public.publicar_documento(text, text, text, text, boolean) from public, anon;
grant execute on function public.publicar_documento(text, text, text, text, boolean) to authenticated;

-- 4) Aceites. Guardam quem, qual versão, quando e de onde (IP e navegador).
--    Não se editam nem se apagam pelo app: o histórico fica preservado.
create table if not exists public.aceites (
  id           uuid primary key default gen_random_uuid(),
  -- Conta excluída: o registro do aceite fica (sem o vínculo), como prova de que foi feito.
  usuario_id   uuid default auth.uid() references auth.users (id) on delete set null,
  documento_id uuid not null references public.documentos_legais (id) on delete restrict,
  tipo         text not null check (tipo in ('termos', 'privacidade')),
  versao       integer not null,
  aceito_em    timestamptz not null default now(),
  ip           text check (ip is null or length(ip) <= 64),
  navegador    text check (navegador is null or length(navegador) <= 300),
  origem       text not null check (origem in ('cadastro', 'primeiro_acesso', 'nova_versao'))
);

create index if not exists aceites_usuario_idx on public.aceites (usuario_id, tipo, versao);

alter table public.aceites enable row level security;

drop policy if exists "aceites: dono ou admin leem" on public.aceites;
create policy "aceites: dono ou admin leem" on public.aceites
  for select to authenticated
  using (usuario_id = (select auth.uid()) or (select public.eh_admin()));

-- Versão que precisa estar aceita: a mais nova marcada como "exige novo aceite"
-- (a versão 1 sempre exige). 0 = ainda não há documento publicado.
create or replace function public.versao_exigida(p_tipo text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(max(versao), 0) from public.documentos_legais
  where tipo = p_tipo and (exige_novo_aceite or versao = 1)
$$;

revoke execute on function public.versao_exigida(text) from public;
grant execute on function public.versao_exigida(text) to anon, authenticated, service_role;

-- Quais documentos o usuário logado ainda precisa aceitar: {} = está tudo em dia.
create or replace function public.aceites_pendentes()
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(t.tipo order by t.tipo), '{}')
  from (values ('privacidade'), ('termos')) as t (tipo)
  where public.versao_exigida(t.tipo) > 0
    and not exists (
      select 1 from public.aceites a
      where a.usuario_id = auth.uid() and a.tipo = t.tipo and a.versao >= public.versao_exigida(t.tipo)
    )
$$;

revoke execute on function public.aceites_pendentes() from public, anon;
grant execute on function public.aceites_pendentes() to authenticated;

-- Registrar o aceite das versões ATUAIS dos Termos e da Privacidade (usuário logado).
create or replace function public.registrar_aceite(p_ip text, p_navegador text, p_origem text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
begin
  if v_usuario is null then
    raise exception 'sem_login';
  end if;
  if p_origem not in ('cadastro', 'primeiro_acesso', 'nova_versao') then
    raise exception 'origem_invalida';
  end if;

  insert into public.aceites (usuario_id, documento_id, tipo, versao, ip, navegador, origem)
  select v_usuario, d.id, d.tipo, d.versao, left(p_ip, 64), left(p_navegador, 300), p_origem
  from public.documentos_legais d
  where d.tipo in ('termos', 'privacidade')
    and d.versao = (select max(x.versao) from public.documentos_legais x where x.tipo = d.tipo);

  if not found then
    raise exception 'sem_documentos';
  end if;
end;
$$;

revoke execute on function public.registrar_aceite(text, text, text) from public, anon;
grant execute on function public.registrar_aceite(text, text, text) to authenticated;

-- Aceite feito no formulário de CADASTRO: a conta ainda não existe nesse momento,
-- então o app manda o aceite junto com o cadastro e este gatilho grava quando a conta nasce.
-- Só vale se as versões enviadas forem as atuais (caixa marcada na hora do cadastro).
create or replace function public.registrar_aceite_do_cadastro()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  if m ? 'aceite_termos_versao' and m ? 'aceite_privacidade_versao' then
    insert into public.aceites (usuario_id, documento_id, tipo, versao, ip, navegador, origem)
    select new.id, d.id, d.tipo, d.versao, left(m ->> 'aceite_ip', 64), left(m ->> 'aceite_navegador', 300), 'cadastro'
    from public.documentos_legais d
    where ((d.tipo = 'termos' and d.versao::text = m ->> 'aceite_termos_versao')
        or (d.tipo = 'privacidade' and d.versao::text = m ->> 'aceite_privacidade_versao'))
      and d.versao = (select max(x.versao) from public.documentos_legais x where x.tipo = d.tipo);

    -- O IP e o navegador ficam só no registro do aceite: tira a cópia dos dados do login.
    begin
      update auth.users
      set raw_user_meta_data = raw_user_meta_data - 'aceite_ip' - 'aceite_navegador' - 'aceite_termos_versao' - 'aceite_privacidade_versao'
      where id = new.id;
    exception when others then
      null;
    end;
  end if;
  return new;
exception when others then
  -- Nunca impede o cadastro: se algo falhar, o aceite é pedido no primeiro acesso.
  return new;
end;
$$;

drop trigger if exists registrar_aceite_do_cadastro on auth.users;
create trigger registrar_aceite_do_cadastro
  after insert on auth.users
  for each row execute function public.registrar_aceite_do_cadastro();

-- 5) Cobranças da assinatura: mais detalhes para o histórico e o comprovante.
alter table public.assinatura_cobrancas
  add column if not exists forma             text check (forma is null or length(forma) <= 30), -- PIX, CREDIT_CARD...
  add column if not exists pago_em           date, -- dia em que o cliente pagou
  add column if not exists confirmado_em     date, -- dia em que o Asaas confirmou
  add column if not exists estornado_em      timestamptz,
  add column if not exists comprovante_asaas text check (comprovante_asaas is null or length(comprovante_asaas) <= 500);

-- Quem pagou (aparece no comprovante). O documento fica guardado JÁ com parte escondida.
alter table public.assinaturas
  add column if not exists pagador_nome      text check (pagador_nome is null or length(pagador_nome) <= 100),
  add column if not exists pagador_documento text check (pagador_documento is null or length(pagador_documento) <= 20);

-- O administrador vê as cobranças e assinaturas de todos (para atendimento).
drop policy if exists "assinatura_cobrancas: admin vê" on public.assinatura_cobrancas;
create policy "assinatura_cobrancas: admin vê" on public.assinatura_cobrancas
  for select to authenticated
  using ((select public.eh_admin()));

drop policy if exists "assinaturas: admin vê" on public.assinaturas;
create policy "assinaturas: admin vê" on public.assinaturas
  for select to authenticated
  using ((select public.eh_admin()));

-- O administrador vê o nome de cada usuário (perfil), para identificar aceites e pedidos.
drop policy if exists "perfis: admin vê" on public.perfis;
create policy "perfis: admin vê" on public.perfis
  for select to authenticated
  using ((select public.eh_admin()));

-- Registros de pagamento guardados mesmo se a conta for excluída (obrigações fiscais).
-- Ficam sem o vínculo com a conta; o código do Asaas (asaas_id) identifica a transação lá.
create table if not exists public.cobrancas_arquivadas (
  asaas_id       text primary key,
  vencimento     date not null,
  valor_centavos bigint not null,
  situacao       text not null,
  forma          text,
  pago_em        date,
  confirmado_em  date,
  estornado_em   timestamptz,
  arquivado_em   timestamptz not null default now()
);

alter table public.cobrancas_arquivadas enable row level security;

drop policy if exists "cobrancas_arquivadas: admin lê" on public.cobrancas_arquivadas;
create policy "cobrancas_arquivadas: admin lê" on public.cobrancas_arquivadas
  for select to authenticated
  using ((select public.eh_admin()));

create or replace function public.arquivar_cobranca()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.cobrancas_arquivadas (asaas_id, vencimento, valor_centavos, situacao, forma, pago_em, confirmado_em, estornado_em)
  values (old.asaas_id, old.vencimento, old.valor_centavos, old.situacao, old.forma, old.pago_em, old.confirmado_em, old.estornado_em)
  on conflict (asaas_id) do nothing;
  return old;
end;
$$;

drop trigger if exists arquivar_cobranca on public.assinatura_cobrancas;
create trigger arquivar_cobranca before delete on public.assinatura_cobrancas
  for each row execute function public.arquivar_cobranca();

-- Gravar quem pagou (só o servidor chama, ao assinar).
create or replace function public.registrar_pagador(p_usuario uuid, p_nome text, p_documento text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.assinaturas set pagador_nome = left(p_nome, 100), pagador_documento = left(p_documento, 20)
  where usuario_id = p_usuario
$$;

revoke execute on function public.registrar_pagador(uuid, text, text) from public, anon, authenticated;
grant execute on function public.registrar_pagador(uuid, text, text) to service_role;

-- Aviso do Asaas (mesma regra do 009) agora guardando forma, datas, estorno e o link do recibo do Asaas.
create or replace function public.processar_evento_asaas(
  p_evento_id text,
  p_tipo text,
  p_cobranca jsonb,
  p_assinatura jsonb
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_assinatura_id text := coalesce(p_cobranca ->> 'subscription', p_assinatura ->> 'id');
  v_usuario       uuid;
  v_referencia    text := coalesce(p_cobranca ->> 'externalReference', p_assinatura ->> 'externalReference');
  v_situacao      text;
  v_data          text;
begin
  insert into public.asaas_eventos (id, tipo) values (p_evento_id, p_tipo)
  on conflict (id) do nothing;
  if not found then
    return 'repetido';
  end if;

  select usuario_id into v_usuario from public.assinaturas where asaas_assinatura_id = v_assinatura_id;

  if v_usuario is null and v_referencia ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select usuario_id into v_usuario from public.assinaturas
    where usuario_id = v_referencia::uuid and (asaas_assinatura_id is null or asaas_assinatura_id = v_assinatura_id);
    if v_usuario is not null and v_assinatura_id is not null then
      update public.assinaturas set asaas_assinatura_id = v_assinatura_id
      where usuario_id = v_usuario and asaas_assinatura_id is null;
    end if;
  end if;

  if v_usuario is null then
    delete from public.asaas_eventos where id = p_evento_id;
    return 'ignorado';
  end if;

  if p_tipo in ('SUBSCRIPTION_DELETED', 'SUBSCRIPTION_INACTIVATED') then
    update public.assinaturas set cancelada_em = coalesce(cancelada_em, now()) where usuario_id = v_usuario;
    return 'ok';
  end if;

  if p_cobranca is null or p_cobranca ->> 'id' is null then
    return 'ignorado';
  end if;

  v_situacao := case
    when p_tipo in ('PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED') then 'paga'
    when p_tipo = 'PAYMENT_OVERDUE' then 'vencida'
    when p_tipo in ('PAYMENT_REFUNDED', 'PAYMENT_CHARGEBACK_REQUESTED', 'PAYMENT_CHARGEBACK_DISPUTE',
                    'PAYMENT_RECEIVED_IN_CASH_UNDONE') then 'estornada'
    when p_tipo = 'PAYMENT_DELETED' then 'removida'
    when p_tipo in ('PAYMENT_CREATED', 'PAYMENT_UPDATED', 'PAYMENT_RESTORED') then 'pendente'
    else null
  end;

  if v_situacao is null then
    return 'ignorado';
  end if;

  insert into public.assinatura_cobrancas
    (asaas_id, usuario_id, vencimento, valor_centavos, situacao, link,
     forma, pago_em, confirmado_em, estornado_em, comprovante_asaas)
  values (
    p_cobranca ->> 'id',
    v_usuario,
    (p_cobranca ->> 'dueDate')::date,
    round(coalesce((p_cobranca ->> 'value')::numeric, 0) * 100)::bigint,
    v_situacao,
    p_cobranca ->> 'invoiceUrl',
    left(nullif(p_cobranca ->> 'billingType', ''), 30),
    case when nullif(coalesce(p_cobranca ->> 'paymentDate', p_cobranca ->> 'clientPaymentDate'), '') ~ '^\d{4}-\d{2}-\d{2}'
         then left(coalesce(p_cobranca ->> 'paymentDate', p_cobranca ->> 'clientPaymentDate'), 10)::date end,
    case when v_situacao = 'paga' then
      coalesce(
        case when nullif(p_cobranca ->> 'confirmedDate', '') ~ '^\d{4}-\d{2}-\d{2}' then left(p_cobranca ->> 'confirmedDate', 10)::date end,
        public.hoje_brasilia())
    end,
    case when v_situacao = 'estornada' then now() end,
    left(nullif(p_cobranca ->> 'transactionReceiptUrl', ''), 500)
  )
  on conflict (asaas_id) do update set
    vencimento = excluded.vencimento,
    valor_centavos = excluded.valor_centavos,
    link = coalesce(excluded.link, public.assinatura_cobrancas.link),
    forma = coalesce(excluded.forma, public.assinatura_cobrancas.forma),
    pago_em = coalesce(excluded.pago_em, public.assinatura_cobrancas.pago_em),
    -- A data de confirmação é a do PRIMEIRO aviso de pagamento (cartão: "confirmado" vem antes de "recebido").
    confirmado_em = coalesce(public.assinatura_cobrancas.confirmado_em, excluded.confirmado_em),
    estornado_em = coalesce(public.assinatura_cobrancas.estornado_em, excluded.estornado_em),
    comprovante_asaas = coalesce(excluded.comprovante_asaas, public.assinatura_cobrancas.comprovante_asaas),
    atualizado_em = now(),
    situacao = case
      when public.assinatura_cobrancas.situacao = 'estornada' then 'estornada'
      when public.assinatura_cobrancas.situacao = 'paga' and excluded.situacao in ('pendente', 'vencida', 'removida') then 'paga'
      else excluded.situacao
    end;

  update public.assinaturas set pago_ate = (
    select (max(c.vencimento) + interval '1 month')::date
    from public.assinatura_cobrancas c
    where c.usuario_id = v_usuario and c.situacao = 'paga'
  )
  where usuario_id = v_usuario;

  return 'ok';
end;
$$;

revoke execute on function public.processar_evento_asaas(text, text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.processar_evento_asaas(text, text, jsonb, jsonb) to service_role;

-- 6) Registro de cada pedido de cancelamento: data, hora e resultado.
--    Só o servidor grava (depois de falar com o Asaas); o usuário vê os próprios.
create table if not exists public.cancelamentos (
  id                  uuid primary key default gen_random_uuid(),
  usuario_id          uuid not null references auth.users (id) on delete cascade,
  solicitado_em       timestamptz not null default now(),
  resultado           text not null check (resultado in ('cancelada', 'falhou', 'ja_cancelada')),
  detalhe             text not null default '' check (length(detalhe) <= 300),
  acesso_ate          date,
  asaas_assinatura_id text
);

create index if not exists cancelamentos_usuario_idx on public.cancelamentos (usuario_id, solicitado_em desc);

alter table public.cancelamentos enable row level security;

drop policy if exists "cancelamentos: dono ou admin leem" on public.cancelamentos;
create policy "cancelamentos: dono ou admin leem" on public.cancelamentos
  for select to authenticated
  using (usuario_id = (select auth.uid()) or (select public.eh_admin()));

-- 7) Pedidos do usuário: reembolso e direitos sobre os dados pessoais (LGPD).
--    O usuário abre; o administrador responde e conclui.
--    Se a conta for excluída, o pedido fica (sem o vínculo), como prova de que foi atendido.
create table if not exists public.solicitacoes (
  id            uuid primary key default gen_random_uuid(),
  usuario_id    uuid default auth.uid() references auth.users (id) on delete set null,
  tipo          text not null check (tipo in ('reembolso', 'exclusao_dados', 'acesso_dados', 'correcao_dados')),
  mensagem      text not null default '' check (length(mensagem) <= 1000),
  situacao      text not null default 'aberta' check (situacao in ('aberta', 'concluida', 'recusada')),
  solicitado_em timestamptz not null default now(),
  respondido_em timestamptz,
  resposta      text not null default '' check (length(resposta) <= 1000),
  respondido_por uuid references auth.users (id) on delete set null
);

create index if not exists solicitacoes_situacao_idx on public.solicitacoes (situacao, solicitado_em);

alter table public.solicitacoes enable row level security;

drop policy if exists "solicitacoes: dono ou admin leem" on public.solicitacoes;
create policy "solicitacoes: dono ou admin leem" on public.solicitacoes
  for select to authenticated
  using (usuario_id = (select auth.uid()) or (select public.eh_admin()));

-- O usuário só abre pedido em nome próprio, e sempre como "aberto".
drop policy if exists "solicitacoes: dono abre" on public.solicitacoes;
create policy "solicitacoes: dono abre" on public.solicitacoes
  for insert to authenticated
  with check (
    usuario_id = (select auth.uid()) and situacao = 'aberta'
    and respondido_em is null and resposta = '' and respondido_por is null
  );

-- Só o administrador responde (pela função abaixo, que registra quem e quando).
create or replace function public.responder_solicitacao(p_id uuid, p_situacao text, p_resposta text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.eh_admin() then
    raise exception 'sem_permissao';
  end if;
  if p_situacao not in ('concluida', 'recusada') then
    raise exception 'situacao_invalida';
  end if;
  update public.solicitacoes set
    situacao = p_situacao,
    resposta = left(coalesce(trim(p_resposta), ''), 1000),
    respondido_em = now(),
    respondido_por = auth.uid()
  where id = p_id and situacao = 'aberta';
  if not found then
    raise exception 'nao_encontrada';
  end if;
end;
$$;

revoke execute on function public.responder_solicitacao(uuid, text, text) from public, anon;
grant execute on function public.responder_solicitacao(uuid, text, text) to authenticated;

-- 7b) Excluir uma conta apaga tudo dela de uma vez (login -> orçamentos -> cobranças -> pagamentos).
--     O "restrict" do 008 (pagamento não deixa a cobrança sumir) barrava essa exclusão no meio do caminho;
--     "no action" mantém a mesma proteção no dia a dia, mas confere só no fim da exclusão.
alter table public.pagamentos drop constraint if exists pagamentos_recebimento_id_fkey;
alter table public.pagamentos
  add constraint pagamentos_recebimento_id_fkey
  foreign key (recebimento_id) references public.orcamento_recebimentos (id) on delete no action;

-- 8) Registro de eventos importantes da área administrativa (quem mudou o quê e quando).
create table if not exists public.registro_admin (
  id         bigint generated always as identity primary key,
  usuario_id uuid references auth.users (id) on delete set null,
  acao       text not null check (length(acao) between 1 and 80),
  detalhe    text not null default '' check (length(detalhe) <= 500),
  criado_em  timestamptz not null default now()
);

alter table public.registro_admin enable row level security;

drop policy if exists "registro_admin: admin lê" on public.registro_admin;
create policy "registro_admin: admin lê" on public.registro_admin
  for select to authenticated
  using ((select public.eh_admin()));

-- Grava sozinho: mudança nos dados do fornecedor, documento publicado e pedido respondido.
create or replace function public.registrar_acao_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'fornecedor' then
    insert into public.registro_admin (usuario_id, acao, detalhe) values (auth.uid(), 'fornecedor_atualizado', '');
  elsif tg_table_name = 'documentos_legais' then
    insert into public.registro_admin (usuario_id, acao, detalhe)
    values (auth.uid(), 'documento_publicado', new.tipo || ' v' || new.versao || case when new.exige_novo_aceite then ' (novo aceite)' else '' end);
  elsif tg_table_name = 'solicitacoes' and new.situacao <> old.situacao then
    insert into public.registro_admin (usuario_id, acao, detalhe)
    values (auth.uid(), 'solicitacao_' || new.situacao, new.tipo || ' ' || new.id);
  end if;
  return new;
end;
$$;

drop trigger if exists fornecedor_registro on public.fornecedor;
create trigger fornecedor_registro after update on public.fornecedor
  for each row execute function public.registrar_acao_admin();

drop trigger if exists documentos_registro on public.documentos_legais;
create trigger documentos_registro after insert on public.documentos_legais
  for each row execute function public.registrar_acao_admin();

drop trigger if exists solicitacoes_registro on public.solicitacoes;
create trigger solicitacoes_registro after update on public.solicitacoes
  for each row execute function public.registrar_acao_admin();

-- "atualizado_em" do fornecedor (função do 001_perfis.sql) e quem atualizou.
create or replace function public.fornecedor_quem_atualizou()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  new.atualizado_por := auth.uid();
  return new;
end;
$$;

drop trigger if exists fornecedor_quem_atualizou on public.fornecedor;
create trigger fornecedor_quem_atualizou before update on public.fornecedor
  for each row execute function public.fornecedor_quem_atualizou();

-- =====================================================================
-- PARA VIRAR ADMINISTRADOR (uma vez só): troque o e-mail e rode esta linha sozinha.
--   insert into public.administradores (usuario_id)
--   select id from auth.users where email = 'SEU-EMAIL-AQUI' on conflict do nothing;
-- =====================================================================
