import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { buscarCompromisso } from "@/lib/agenda/dados";
import { dataBR, hojeEmBrasilia, horaFalada, nomeDoDia, rotuloDoDia } from "@/lib/agenda/datas";
import { linkLigar, linkMapa, linkWhatsApp, mensagemConfirmacao } from "@/lib/agenda/links";
import { status as infoStatus, lembrete as infoLembrete, rotuloDuracao, tipo as infoTipo } from "@/lib/agenda/tipos";
import { buscarDadosEmpresa } from "@/lib/empresa";
import { mascararTelefone } from "@/lib/formatos";
import { createClient } from "@/lib/supabase/server";
import { BotaoLigar } from "./botao-ligar";
import { BotoesStatus } from "./botoes-status";

export const metadata = { title: "Compromisso | OrçaSempre" };

export default function CompromissoPage({ params }: PageProps<"/painel/agenda/[id]">) {
  return (
    <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
      <Conteudo params={params} />
    </Suspense>
  );
}

function BotaoAcao({ href, icone, rotulo, externo }: { href: string | null; icone: string; rotulo: string; externo?: boolean }) {
  const classe = "flex min-h-16 flex-col items-center justify-center rounded-xl text-sm font-medium";
  if (!href) {
    return (
      <span className={`${classe} bg-slate-100 text-slate-500`} title="Falta essa informação no compromisso">
        <span className="text-xl opacity-50" aria-hidden>
          {icone}
        </span>
        {rotulo}
      </span>
    );
  }
  return (
    <a
      href={href}
      {...(externo ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={`${classe} bg-white text-slate-800 shadow-sm ring-1 ring-slate-200 hover:ring-blue-300`}
    >
      <span className="text-xl" aria-hidden>
        {icone}
      </span>
      {rotulo}
    </a>
  );
}

function Linha({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 py-2">
      <dt className="w-24 shrink-0 text-sm text-slate-600">{rotulo}</dt>
      <dd className="min-w-0 flex-1 break-words text-slate-900">{children}</dd>
    </div>
  );
}

async function Conteudo({ params }: Pick<PageProps<"/painel/agenda/[id]">, "params">) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [c, empresa] = await Promise.all([buscarCompromisso(supabase, user.id, id), buscarDadosEmpresa(supabase, user.id)]);
  if (!c) notFound();

  const st = infoStatus(c.status);
  const hoje = hojeEmBrasilia();
  const eletricista = empresa?.responsavel || empresa?.nomeEmpresa || "";
  const mensagem = mensagemConfirmacao({ clienteNome: c.clienteNome, data: c.data, hora: c.hora, eletricista });
  const duracao = rotuloDuracao(c.duracaoMinutos);
  const lemb = infoLembrete(c.lembrete);

  return (
    <div className="space-y-4">
      <div>
        <Link href={`/painel/agenda?visao=semana&dia=${c.data}`} className="text-sm font-medium text-blue-700 hover:underline">
          ← Agenda
        </Link>
        <div className="mt-1 flex items-start justify-between gap-2">
          <h1 className={`text-2xl font-bold ${c.status === "cancelado" ? "text-slate-500 line-through" : "text-slate-900"}`}>{c.titulo}</h1>
          <span className={`mt-1 shrink-0 rounded-full px-2.5 py-0.5 text-sm font-medium ${st.selo}`}>{st.rotulo}</span>
        </div>
        <p className="mt-1 text-lg text-slate-700">
          {rotuloDoDia(c.data, hoje)} ({nomeDoDia(c.data)}, {dataBR(c.data)}) às <strong>{horaFalada(c.hora)}</strong>
          {duracao && <span className="text-slate-600"> · {duracao}</span>}
        </p>
      </div>

      {/* Ações rápidas */}
      <div className="grid grid-cols-3 gap-2">
        <BotaoLigar link={linkLigar(c.clienteTelefone)} numero={mascararTelefone(c.clienteTelefone)} />
        <BotaoAcao href={linkWhatsApp(c.clienteTelefone, mensagem)} icone="💬" rotulo="WhatsApp" externo />
        <BotaoAcao href={linkMapa(c.endereco)} icone="📍" rotulo="Abrir no mapa" externo />
      </div>

      <section className="rounded-2xl bg-white px-4 py-2 shadow-sm ring-1 ring-slate-200 sm:px-6">
        <dl className="divide-y divide-slate-100">
          <Linha rotulo="Tipo">
            {infoTipo(c.tipo).icone} {infoTipo(c.tipo).rotulo}
          </Linha>
          {c.clienteNome && <Linha rotulo="Cliente">{c.clienteNome}</Linha>}
          {c.clienteTelefone && <Linha rotulo="Telefone">{mascararTelefone(c.clienteTelefone)}</Linha>}
          {c.endereco && <Linha rotulo="Endereço">{c.endereco}</Linha>}
          {c.orcamentoId && (
            <Linha rotulo="Orçamento">
              <Link href={`/painel/orcamentos/${c.orcamentoId}`} className="font-medium text-blue-700 hover:underline">
                Ver orçamento ligado →
              </Link>
            </Linha>
          )}
          <Linha rotulo="Lembrete">
            {lemb.rotulo}
            {c.lembreteEnviadoEm && <span className="text-sm text-slate-600"> · já avisado</span>}
          </Linha>
          {c.observacoes && (
            <Linha rotulo="Observações">
              <span className="whitespace-pre-line">{c.observacoes}</span>
            </Linha>
          )}
        </dl>
      </section>

      <BotoesStatus id={c.id} status={c.status} />

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-sm">
        <Link href={`/painel/agenda/${c.id}/editar`} className="font-medium text-blue-700 hover:underline">
          ✏️ Editar dados
        </Link>
        <a href={`/painel/agenda/${c.id}/calendario`} className="font-medium text-blue-700 hover:underline">
          📲 Adicionar ao calendário do celular
        </a>
      </div>
    </div>
  );
}
