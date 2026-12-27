-- =====================================================================
-- OrçaFácil — Versão 1 dos documentos legais (MINUTAS para revisão jurídica).
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Precisa do 010_legal.sql já rodado. Só insere se o documento ainda não tiver versão
-- (pode rodar mais de uma vez). Versões novas: publique pela área /admin do app.
--
-- Formato do texto: "## " título de seção, "### " subtítulo, "- " item de lista,
-- linha em branco separa parágrafos, **negrito**. Os campos entre {{ }} são
-- preenchidos sozinhos com os dados de /admin > Fornecedor (vazio = "ainda não informado").
-- =====================================================================

insert into public.documentos_legais (tipo, versao, titulo, conteudo, resumo_mudancas, exige_novo_aceite)
select 'termos', 1, 'Termos de Uso', $doc$
## 1. Apresentação

O {{nome_fantasia}} é uma plataforma online (software como serviço) para eletricistas e outros profissionais autônomos criarem orçamentos, organizarem a agenda de serviços, controlarem o financeiro do negócio e manterem seus preços de serviços e materiais.

Ao criar uma conta e marcar a caixa "Li e aceito os Termos de Uso", você declara que leu e concorda com estes Termos. Leia também a **Política de Privacidade**, que explica como os dados pessoais são tratados.

## 2. Quem fornece o serviço

- Nome: {{fornecedor_nome}}
- CPF/CNPJ: {{fornecedor_documento}}
- Endereço: {{fornecedor_endereco}}
- E-mail de atendimento: {{fornecedor_email}}
- Telefone / WhatsApp: {{fornecedor_telefone}}
- Responsável pelo serviço: {{fornecedor_responsavel}}

Esses dados também ficam na página "Sobre o OrçaFácil".

## 3. O que o OrçaFácil faz

- Criação de orçamentos (detalhados ou com valor fechado), com serviços, materiais, condições de pagamento e geração de PDF para enviar ao seu cliente, inclusive com mensagem pronta para o WhatsApp.
- Catálogo de serviços, materiais sugeridos por serviço e tabela com os seus preços.
- Agenda de compromissos, com lembretes no próprio aparelho (quando você permite as notificações).
- Financeiro: contas a receber, pagamentos recebidos, despesas, lucro por obra, recibos e cobrança com Pix.
- Dados da sua empresa (logo, contatos, CPF/CNPJ e dados de pagamento) que aparecem nos documentos que você gera.

Preços médios e materiais sugeridos são **apenas referências**. Conferir quantidades, valores, normas técnicas e a viabilidade de cada serviço é responsabilidade do profissional.

O OrçaFácil não emite nota fiscal, não presta serviços elétricos e não participa da negociação entre você e os seus clientes.

## 4. Cadastro e responsabilidades do usuário

- Para usar o OrçaFácil é preciso ter 18 anos ou mais.
- Você deve informar dados verdadeiros e mantê-los atualizados.
- A conta é pessoal. Guarde sua senha e não a compartilhe: você responde pelo que for feito com a sua conta. Se suspeitar de uso indevido, troque a senha e avise o atendimento.
- Os dados dos seus clientes que você cadastra (nome, telefone, endereço do serviço e valores) são de sua responsabilidade: use-os somente para a sua atividade profissional e informe seus clientes sobre esse uso. Veja a Política de Privacidade, seção "Papéis".

## 5. Regras de utilização

Não é permitido:

- usar o OrçaFácil para atividades ilegais, fraudes ou para enganar clientes;
- tentar acessar dados de outros usuários, burlar o limite do plano grátis ou as regras de pagamento, ou explorar falhas do sistema;
- usar robôs para copiar dados em massa, sobrecarregar o serviço ou fazer engenharia reversa do software;
- cadastrar conteúdo ofensivo, discriminatório ou que viole direitos de outras pessoas.

## 6. Planos, preços e pagamentos

### Plano grátis

- Cada conta pode criar **{{limite_gratis}} orçamentos grátis no total** (não é por mês). Excluir um orçamento não devolve o crédito.
- Orçamentos criados no plano grátis levam a marca "Feito com OrçaFácil" no PDF e na mensagem do WhatsApp.
- Depois de usar os orçamentos grátis, tudo o que você já cadastrou continua disponível para consultar e editar; só a criação de novos orçamentos fica bloqueada até você assinar.

### Assinatura

- Valores: **{{preco}} por mês** (plano mensal) ou **{{preco_anual}} por ano** (plano anual, com {{desconto_anual}}% de desconto, o equivalente a {{preco_anual_mes}} por mês). Os dois têm orçamentos ilimitados e sem a marca.
- O plano anual é cobrado de uma vez, no início de cada ano de assinatura.
- Formas de pagamento: cartão de crédito ou Pix, processados pelo **Asaas**, instituição de pagamento parceira. Os dados do cartão são digitados diretamente na página do Asaas: o OrçaFácil não recebe nem guarda esses dados.
- O acesso ilimitado é liberado somente depois que o Asaas confirma o pagamento.
- Se o preço mudar, você será avisado com antecedência e o novo valor só valerá a partir da renovação seguinte ao aviso.
- Os comprovantes ficam em "Minha assinatura > Histórico de pagamentos". O comprovante de pagamento **não é nota fiscal**.

## 7. Renovação da assinatura

- A assinatura renova automaticamente até você cancelar: o plano mensal a cada mês e o plano anual a cada ano.
- Você pode mudar do plano mensal para o anual quando quiser. O anual começa quando o mês já pago terminar.
- No cartão de crédito, cada renovação é cobrada no cartão informado, conforme as regras do Asaas.
- No Pix, a cada renovação (mês ou ano) é gerada uma nova cobrança, que aparece em "Minha assinatura" com o link para pagar.
- Em caso de atraso, há tolerância de **{{tolerancia_dias}} dias** depois do vencimento. Passado esse prazo, a criação de novos orçamentos fica bloqueada até o pagamento. Nenhum dado é apagado por atraso.

## 8. Cancelamento

- Você pode cancelar quando quiser, pelo próprio app, em "Minha assinatura > Cancelar assinatura". Não há multa nem tempo mínimo de permanência.
- O cancelamento impede novas cobranças. O acesso ilimitado continua até o fim do período já pago; depois disso, a conta volta ao plano grátis.
- **Direito de arrependimento:** em até 7 dias depois da primeira contratação da assinatura, você pode pedir o reembolso integral do valor pago (art. 49 do Código de Defesa do Consumidor).
- **Plano anual:** se você cancelar depois dos 7 dias, pode pedir a devolução do valor dos meses não usados. Os meses já usados, contando o mês em andamento, são descontados pelo preço do plano mensal ({{preco}} por mês), sem o desconto. Com o reembolso, o acesso ilimitado termina no dia em que ele for feito.
- Todos os detalhes estão na página "Regras de Cancelamento".

## 9. Disponibilidade e manutenção

- Trabalhamos para manter o OrçaFácil disponível, mas não é possível garantir funcionamento sem nenhuma interrupção: podem ocorrer manutenções, falhas de internet ou dos provedores de hospedagem, banco de dados e pagamento.
- Sempre que possível, manutenções programadas serão avisadas com antecedência.
- Funcionalidades podem ser melhoradas, alteradas ou retiradas. Mudanças que reduzam de forma relevante o que é oferecido na assinatura serão avisadas com antecedência.
- Recomendamos guardar o PDF dos orçamentos e recibos importantes.

## 10. Limitações de responsabilidade

O OrçaFácil é uma ferramenta de apoio à gestão. Ele não responde por:

- preços, quantidades e condições definidos por você nos orçamentos;
- negociações, serviços e pagamentos entre você e os seus clientes;
- obrigações fiscais, trabalhistas e técnicas do profissional (por exemplo, normas técnicas e responsabilidade técnica pelo serviço);
- prejuízos causados por senha compartilhada, uso indevido da conta ou ações de terceiros fora do nosso controle razoável.

Nada nestes Termos afasta direitos garantidos pelo Código de Defesa do Consumidor, quando ele se aplicar.

## 11. Propriedade intelectual

- O software, a marca OrçaFácil, o visual, os textos e o catálogo de serviços e materiais pertencem ao fornecedor. Enquanto a sua conta estiver ativa, você recebe uma licença de uso pessoal, não exclusiva e intransferível.
- O seu conteúdo (logo, orçamentos, preços e dados de clientes) continua sendo seu. Você autoriza o OrçaFácil apenas a guardá-lo e processá-lo para prestar o serviço.

## 12. Suspensão e encerramento de contas

- Você pode encerrar a sua conta pedindo a exclusão em "Meu negócio > Privacidade e meus dados".
- Contas que violem estes Termos podem ser suspensas ou encerradas, com aviso prévio e oportunidade de explicação, salvo em casos graves (como fraude, ataque ao sistema ou ordem judicial).
- Valores já pagos serão tratados conforme a lei.

## 13. Alterações destes Termos

- Estes Termos podem ser atualizados. Cada versão tem número e data, e as versões anteriores ficam guardadas.
- Quando houver mudança relevante, você será avisado no app e precisará aceitar a nova versão para continuar usando. Se não concordar, pode cancelar a assinatura e pedir a exclusão da conta.

## 14. Canais de atendimento

- E-mail: {{fornecedor_email}}
- Telefone / WhatsApp: {{fornecedor_telefone}}
- Pedidos de reembolso e sobre dados pessoais também podem ser feitos pelo próprio app.

## 15. Legislação e foro

Estes Termos seguem as leis brasileiras. Quando o usuário for consumidor, fica eleito o foro do seu domicílio, como garante o Código de Defesa do Consumidor. Nos demais casos, fica eleito o foro do domicílio do fornecedor.
$doc$, 'Primeira versão.', true
where not exists (select 1 from public.documentos_legais where tipo = 'termos');

insert into public.documentos_legais (tipo, versao, titulo, conteudo, resumo_mudancas, exige_novo_aceite)
select 'privacidade', 1, 'Política de Privacidade', $doc$
## 1. Sobre esta política

Esta Política explica, de forma simples, quais dados pessoais o {{nome_fantasia}} trata, por que, com quem compartilha e como você exerce os seus direitos, conforme a Lei Geral de Proteção de Dados (Lei nº 13.709/2018, "LGPD").

Marcar "Li e estou ciente da Política de Privacidade" no cadastro **não é uma autorização genérica**: serve apenas para registrar que você foi informado. Cada uso de dados descrito aqui tem a sua própria justificativa legal.

## 2. Quem é o responsável

- Controlador: {{fornecedor_nome}}
- CPF/CNPJ: {{fornecedor_documento}}
- Endereço: {{fornecedor_endereco}}
- Encarregado pelo tratamento de dados: {{encarregado}}
- Contato para assuntos de privacidade: {{fornecedor_email}}

## 3. Papéis: quem decide sobre cada dado

- **Dados da sua conta, da sua assinatura e do uso do app:** o OrçaFácil é o **controlador** (decide como e por que são tratados).
- **Dados dos seus clientes** que você cadastra (nome, telefone, endereço do serviço, orçamentos e pagamentos): **você, profissional, é o controlador**, e o OrçaFácil atua como **operador**, tratando esses dados somente para guardar e mostrar para você, seguindo as suas instruções. O OrçaFácil não usa esses dados para outros fins, não os vende e não entra em contato com os seus clientes.
- Se um cliente seu pedir acesso ou exclusão dos dados dele, ele deve falar com você. Se o pedido chegar até nós, encaminharemos a você.

## 4. Dados que tratamos e por quê

### Conta e perfil

- Nome, telefone / WhatsApp, e-mail e nome da empresa (opcional): para criar e proteger a sua conta e falar com você sobre o serviço. Base legal: execução do contrato.
- Senha: guardada de forma criptografada pelo serviço de login. Ninguém do OrçaFácil consegue vê-la.
- Se você entrar com o Google: nome, e-mail e identificador da sua conta Google, enviados pelo próprio Google.

### Dados da sua empresa (opcionais)

- CPF ou CNPJ, e-mail comercial, Instagram, logo, chave Pix, dados bancários e páginas de apresentação da empresa: para aparecerem nos orçamentos, recibos e cobranças que **você** gera e envia. Base legal: execução do contrato.

### Dados dos seus clientes

- Nome e telefone do cliente (orçamentos e agenda), endereço do serviço (agenda), observações, serviços, materiais, valores, pagamentos recebidos e despesas da obra. Tratados como operador, conforme a seção 3.

### Assinatura e pagamentos

- Ao assinar, você informa nome, e-mail e CPF ou CNPJ do pagador. Esses dados são enviados ao **Asaas**, porque são exigidos para emitir a cobrança. No OrçaFácil ficam guardados apenas o nome e o CPF/CNPJ **com parte escondida**, para aparecer no comprovante.
- Também guardamos a forma de pagamento, valores, vencimentos, datas de pagamento e confirmação, situação (paga, pendente, estornada) e os códigos das transações no Asaas. Base legal: execução do contrato e cumprimento de obrigações legais.
- **Dados do cartão de crédito nunca passam pelo OrçaFácil:** são digitados diretamente na página do Asaas.

### Aceites e pedidos

- Versão dos documentos aceitos, data e hora, endereço IP e navegador usados no aceite: para comprovar o aceite. Base legal: exercício regular de direitos.
- Pedidos de reembolso e de direitos sobre dados (conteúdo, datas e resposta): para atender e comprovar o atendimento.
- Registro de cada pedido de cancelamento (data, hora e resultado).

### Dados técnicos

- Cookies essenciais de sessão, que mantêm você conectado. **Não usamos cookies de publicidade nem ferramentas de rastreamento de terceiros.**
- Registros técnicos de acesso (como IP, data e hora), mantidos pelos provedores de hospedagem para segurança, pelo prazo exigido pelo Marco Civil da Internet (Lei nº 12.965/2014).
- Lembretes da agenda usam as notificações do seu navegador, somente se você permitir.

## 5. Como usamos os dados

- Prestar o serviço e as funções que você usa.
- Processar a assinatura, liberar o acesso após a confirmação do pagamento e emitir comprovantes.
- Atender pedidos de suporte, reembolso e de privacidade.
- Proteger o sistema, prevenir fraudes e garantir as regras do plano grátis.
- Cumprir obrigações legais e avisar sobre mudanças nestes documentos.

**Não vendemos dados pessoais** e não usamos os dados dos seus clientes para publicidade.

## 6. Onde os dados ficam guardados

- Banco de dados, login e arquivos: **Supabase**. Hospedagem do site: **Vercel**.
- Esses provedores podem manter servidores fora do Brasil. Nesses casos, a transferência internacional segue o art. 33 da LGPD, com as garantias contratuais oferecidas pelos provedores.
- A **logo da empresa** fica em uma pasta de acesso por link, para aparecer no PDF dos orçamentos: quem tiver o link consegue ver a imagem. As páginas de apresentação da empresa ficam em pasta privada.

## 7. Com quem compartilhamos

- **Asaas** (pagamentos): nome, e-mail e CPF/CNPJ do pagador e os valores da assinatura.
- **Supabase e Vercel** (infraestrutura): guardam e processam os dados em nosso nome.
- **Google**: somente se você escolher entrar com a conta Google.
- **WhatsApp**: quando você toca em "Enviar pelo WhatsApp", o app abre o WhatsApp com a mensagem pronta, e o envio é feito por você, sob as regras do WhatsApp.
- Autoridades públicas, quando houver obrigação legal ou ordem judicial.

## 8. Como protegemos os dados

- Conexão criptografada (HTTPS) e senhas criptografadas.
- Regras no banco de dados que isolam as informações de cada usuário: cada conta só vê os próprios dados.
- Chaves de acesso aos serviços guardadas somente no servidor, e área administrativa restrita a pessoas autorizadas.

Nenhum sistema é totalmente invulnerável. Se ocorrer um incidente de segurança relevante, comunicaremos a Autoridade Nacional de Proteção de Dados (ANPD) e as pessoas afetadas, como manda a LGPD.

## 9. Por quanto tempo guardamos

- Enquanto a sua conta existir.
- Depois de um pedido de exclusão confirmado, os dados da conta e os dados dos seus clientes são apagados. Ficam guardados, **sem vínculo com a conta**, apenas o que a lei exige ou o que serve de prova: o resumo dos pagamentos (valor, datas, situação e código da transação no Asaas, pelo prazo das obrigações fiscais), o registro dos aceites e dos pedidos atendidos. Os registros de acesso seguem o prazo do Marco Civil da Internet.

## 10. Seus direitos

Você pode pedir: confirmação de que tratamos seus dados, acesso, correção, anonimização, bloqueio ou eliminação de dados desnecessários, portabilidade, informação sobre com quem compartilhamos e exclusão da conta.

- Como pedir: no app, em "Meu negócio > Privacidade e meus dados", ou pelo e-mail {{fornecedor_email}}.
- Muitos dados você mesmo corrige em "Meu negócio > Dados da Empresa".
- Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).

## 11. Menores de idade

O OrçaFácil é destinado a profissionais maiores de 18 anos.

## 12. Alterações desta Política

Esta Política pode ser atualizada. Cada versão tem número e data, e as anteriores ficam guardadas. Mudanças relevantes serão avisadas no app antes de valerem.

## 13. Contato

Dúvidas sobre privacidade: {{fornecedor_email}}.
$doc$, 'Primeira versão.', true
where not exists (select 1 from public.documentos_legais where tipo = 'privacidade');

insert into public.documentos_legais (tipo, versao, titulo, conteudo, resumo_mudancas, exige_novo_aceite)
select 'cancelamento', 1, 'Regras de Cancelamento', $doc$
## Como cancelar

Pelo próprio app, a qualquer momento: "Meu negócio > Minha assinatura > Cancelar assinatura". Você vê o que vai acontecer antes de confirmar e recebe a confirmação na hora. Não há multa nem tempo mínimo de permanência.

## O que acontece quando você cancela

- **Nenhuma nova cobrança é feita.** A renovação automática é desligada no Asaas.
- O acesso ilimitado continua até o **fim do período já pago**. Depois disso, a conta volta ao plano grátis.
- Cobranças ainda não pagas da assinatura são canceladas junto. Nenhuma multa é cobrada.
- Você pode voltar a assinar quando quiser.

## Seus dados depois do cancelamento

Nada é apagado: orçamentos, clientes, agenda e financeiro continuam disponíveis para consultar e editar. Só a criação de novos orçamentos segue as regras do plano grátis. Se quiser apagar tudo, peça a exclusão da conta em "Meu negócio > Privacidade e meus dados".

## Reembolso

- **Arrependimento (até 7 dias):** em até 7 dias depois da primeira contratação da assinatura, você pode pedir o reembolso integral (art. 49 do Código de Defesa do Consumidor). Peça pelo botão na tela de cancelamento ou pelo e-mail {{fornecedor_email}}.
- **Depois de 7 dias, no plano mensal:** o mês em andamento não é devolvido de forma proporcional, e o acesso continua até o fim do período pago.
- **Depois de 7 dias, no plano anual:** você pode pedir a devolução dos meses não usados. Os meses já usados, contando o mês em andamento, são descontados pelo preço do plano mensal ({{preco}} por mês), sem o desconto. Exemplo: cancelando no 3º mês, você recebe {{preco_anual}} menos 3 × {{preco}}. Com o reembolso, o acesso ilimitado termina no dia em que ele for feito. Se não pedir o reembolso, o acesso continua até o fim do ano pago.
- **Cobrança indevida** (por exemplo, em duplicidade ou depois do cancelamento): devolvemos o valor integral.
- O reembolso é feito pelo Asaas: no cartão, aparece como estorno na fatura, conforme o prazo da operadora; no Pix, o valor volta para a conta de onde saiu.

## Registro do pedido

Cada pedido de cancelamento fica registrado com data, hora e resultado, e você pode consultá-lo na tela de cancelamento.

## Atendimento

Dúvidas: {{fornecedor_email}} ou {{fornecedor_telefone}}.
$doc$, 'Primeira versão.', false
where not exists (select 1 from public.documentos_legais where tipo = 'cancelamento');
