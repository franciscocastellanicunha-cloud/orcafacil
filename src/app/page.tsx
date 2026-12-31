import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/ui";
import { ANUAL_POR_MES_CENTAVOS, DESCONTO_ANUAL_PERCENTUAL, ECONOMIA_ANUAL_CENTAVOS, GRATIS_LIMITE, PRECO_ANUAL_CENTAVOS, PRECO_CENTAVOS } from "@/lib/assinatura/plano";
import { formatarDinheiro } from "@/lib/orcamento/calculos";
import { DEPOIMENTOS, EM_BREVE, SITE_URL, linkWhatsAppDuvidas } from "@/lib/site";
import { BarraFixaCelular, BotaoCadastro } from "./_site/botao-cadastro";
import { Demonstracao } from "./_site/demonstracao";
import { TelaAgenda, TelaFinanceiro, TelaMontar, TelaOrcamento } from "./_site/telas";

// Site de vendas (página inicial). Quem já está logado é levado ao painel pelo proxy.

const TITULO = "OrçaSempre: aplicativo de orçamento para eletricista";
const DESCRICAO =
  "Monte orçamento de serviço elétrico no celular, com seus preços, e mande em PDF pelo WhatsApp. Agenda e controle de quem pagou. Comece grátis.";

export const metadata: Metadata = {
  title: TITULO,
  description: DESCRICAO,
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: "/" },
  keywords: [
    "aplicativo de orçamento para eletricista",
    "app de orçamento para eletricista",
    "orçamento de serviço elétrico",
    "como fazer orçamento de eletricista",
    "tabela de preço eletricista",
    "orçamento eletricista Brasília",
    "aplicativo para eletricista autônomo",
  ],
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: "/",
    siteName: "OrçaSempre",
    title: "OrçaSempre: orçamento profissional na mão do cliente",
    description: "Monte o orçamento no celular e mande em PDF pelo WhatsApp. Os 5 primeiros são grátis.",
  },
  twitter: { card: "summary_large_image" },
};

const MENSAL = formatarDinheiro(PRECO_CENTAVOS);
const ANUAL = formatarDinheiro(PRECO_ANUAL_CENTAVOS);

const PERGUNTAS = [
  {
    p: "Preciso pagar para testar?",
    r: `Não. Você cria a conta e faz ${GRATIS_LIMITE} orçamentos sem pagar nada. O cadastro não pede cartão.`,
  },
  {
    p: `O que acontece depois dos ${GRATIS_LIMITE} orçamentos?`,
    r: `Você só deixa de criar orçamentos novos. Os orçamentos que já fez, a agenda, o financeiro e os seus preços continuam funcionando. Para voltar a criar, é só assinar: ${MENSAL} por mês, ou ${ANUAL} por ano com ${DESCONTO_ANUAL_PERCENTUAL}% de desconto.`,
  },
  {
    p: "Funciona no celular?",
    r: "Sim. Foi feito para o celular: abre no navegador (Chrome ou Safari), sem instalar nada. Também funciona no computador.",
  },
  {
    p: "Como cancelo?",
    r: "No próprio app: Meu negócio → Minha assinatura → Cancelar assinatura. Não tem multa nem fidelidade. Você continua usando até o fim do mês já pago. Nos 7 primeiros dias depois do primeiro pagamento, dá para pedir o dinheiro de volta. No plano anual, depois disso você recebe de volta os meses que não usou (os usados são cobrados pelo preço do mensal).",
  },
  {
    p: "Meus dados ficam seguros?",
    r: "Cada conta só enxerga os próprios orçamentos, clientes e valores. O pagamento é por Pix, gerado pelo Asaas: o OrçaSempre não vê nem guarda seus dados bancários. E você pode pedir a exclusão dos seus dados pelo app quando quiser.",
  },
];

const COMPARACAO = [
  ["Aparência", "Letra à mão ou mensagem solta", "PDF com o nome da sua empresa"],
  ["Conta", "Na calculadora, fácil errar", "Soma sozinho"],
  ["Material", "Fácil esquecer um item", "Sugere os materiais do serviço"],
  ["Preço", "Cada vez um valor", "Seus preços guardados em 3 faixas"],
  ["Quem deve", "Na cabeça ou no caderno", "Lista de quem pagou e quanto falta"],
  ["Compromissos", "Perdidos nas conversas", "Agenda com aviso no celular"],
];

// ---------- Peças de layout (mesmo espaçamento em todo o site) ----------

function Secao({
  id,
  etiqueta,
  titulo,
  subtitulo,
  children,
  fundo = "bg-white",
  centro = false,
}: {
  id?: string;
  etiqueta?: string;
  titulo: string;
  subtitulo?: string;
  children: React.ReactNode;
  fundo?: string;
  centro?: boolean;
}) {
  const idTitulo = id ? `${id}-titulo` : undefined;
  return (
    <section id={id} aria-labelledby={idTitulo} className={`scroll-mt-20 px-5 py-20 sm:px-8 sm:py-28 ${fundo}`}>
      <div className="mx-auto max-w-6xl">
        <header className={centro ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
          {etiqueta && <p className="text-sm font-bold uppercase tracking-[0.14em] text-blue-700">{etiqueta}</p>}
          <h2 id={idTitulo} className="mt-3 text-[2rem] font-black leading-[1.15] tracking-tight text-slate-900 sm:text-[2.6rem]">
            {titulo}
          </h2>
          {subtitulo && <p className="mt-5 text-lg leading-relaxed text-slate-600">{subtitulo}</p>}
        </header>
        <div className="mt-12 sm:mt-16">{children}</div>
      </div>
    </section>
  );
}

function Check({ claro = false }: { claro?: boolean }) {
  return (
    <span
      aria-hidden
      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-sm font-black ${claro ? "bg-amber-400 text-slate-900" : "bg-blue-100 text-blue-800"}`}
    >
      ✓
    </span>
  );
}

function ListaCheck({ itens, claro = false }: { itens: string[]; claro?: boolean }) {
  return (
    <ul className="space-y-4">
      {itens.map((i) => (
        <li key={i} className={`flex gap-3 text-base leading-relaxed ${claro ? "text-slate-100" : "text-slate-700"}`}>
          <Check claro={claro} />
          <span>{i}</span>
        </li>
      ))}
    </ul>
  );
}

function Funcionalidade({
  icone,
  titulo,
  texto,
  itens,
  tela,
  invertido = false,
}: {
  icone: string;
  titulo: string;
  texto: string;
  itens: string[];
  tela: React.ReactNode;
  invertido?: boolean;
}) {
  return (
    <article className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200">
      <div className="grid items-center lg:grid-cols-2">
        <div className={`p-7 sm:p-12 ${invertido ? "lg:order-2" : ""}`}>
          <span aria-hidden className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-3xl">
            {icone}
          </span>
          <h3 className="mt-6 text-2xl font-bold leading-snug text-slate-900 sm:text-[1.75rem]">{titulo}</h3>
          <p className="mt-4 max-w-md text-lg leading-relaxed text-slate-600">{texto}</p>
          <div className="mt-8">
            <ListaCheck itens={itens} />
          </div>
        </div>
        <div className={`bg-gradient-to-br from-blue-50 to-slate-100 px-6 py-10 sm:py-14 ${invertido ? "lg:order-1" : ""}`}>{tela}</div>
      </div>
    </article>
  );
}

// ---------- Página ----------

export default function SiteDeVendas() {
  const whatsapp = linkWhatsAppDuvidas();

  const dadosEstruturados = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "OrçaSempre",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web, Android, iOS",
      description: DESCRICAO,
      url: SITE_URL,
      offers: [
        { "@type": "Offer", name: "Grátis", price: "0", priceCurrency: "BRL" },
        { "@type": "Offer", name: "Assinatura mensal", price: (PRECO_CENTAVOS / 100).toFixed(2), priceCurrency: "BRL" },
        { "@type": "Offer", name: "Assinatura anual", price: (PRECO_ANUAL_CENTAVOS / 100).toFixed(2), priceCurrency: "BRL" },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: PERGUNTAS.map((q) => ({ "@type": "Question", name: q.p, acceptedAnswer: { "@type": "Answer", text: q.r } })),
    },
  ];

  return (
    <div className="flex-1 bg-white pb-24 text-slate-900 sm:pb-0">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dadosEstruturados).replace(/</g, "\\u003c") }} />

      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3">
        Pular para o conteúdo
      </a>

      {/* Menu do topo */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:h-[4.5rem] sm:px-8">
          <Link href="/" aria-label="OrçaSempre, página inicial">
            <Logo />
          </Link>
          <nav className="flex items-center gap-1 sm:gap-2" aria-label="Principal">
            <a href="#como-funciona" className="hidden rounded-lg px-3 py-2 text-base font-medium text-slate-600 hover:text-slate-900 lg:inline-block">
              Como funciona
            </a>
            <a href="#planos" className="hidden rounded-lg px-3 py-2 text-base font-medium text-slate-600 hover:text-slate-900 md:inline-block">
              Planos
            </a>
            <a href="#perguntas" className="hidden rounded-lg px-3 py-2 text-base font-medium text-slate-600 hover:text-slate-900 md:inline-block">
              Dúvidas
            </a>
            <Link href="/login" className="inline-flex min-h-11 items-center rounded-lg px-3 text-base font-semibold text-blue-700 hover:bg-blue-50">
              Entrar
            </Link>
            <span className="ml-1 hidden sm:inline-flex">
              <BotaoCadastro lugar="topo_menu" texto="Começar grátis" pequeno />
            </span>
          </nav>
        </div>
      </header>

      <main id="conteudo">
        {/* 1. Topo */}
        <section className="relative overflow-hidden bg-gradient-to-b from-blue-50 via-white to-white px-5 pb-20 pt-12 sm:px-8 sm:pb-28 sm:pt-20">
          <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[1.1fr_1fr] lg:gap-20">
            <div className="max-w-xl">
              <p className="inline-flex items-center gap-2 rounded-full bg-amber-100 px-4 py-1.5 text-sm font-bold text-amber-900">
                <span aria-hidden>⚡</span> Para eletricista autônomo
              </p>
              <h1 className="mt-6 text-[2.15rem] font-black leading-[1.12] tracking-tight text-slate-900 sm:text-5xl lg:text-[3.4rem]">
                Orçamento profissional na mão do cliente, sem perder a noite fazendo conta.
              </h1>
              <p className="mt-6 text-lg leading-relaxed text-slate-600 sm:text-xl">
                Monte no celular, com os seus preços, e mande em PDF pelo WhatsApp ainda na casa do cliente.
              </p>
              <div className="mt-10">
                <BotaoCadastro lugar="topo" className="w-full sm:w-auto" />
              </div>
              <ul className="mt-8 flex flex-col gap-3 text-base text-slate-700 sm:flex-row sm:flex-wrap sm:gap-x-6">
                {[`${GRATIS_LIMITE} orçamentos grátis`, "Não pede cartão", "Funciona no celular"].map((t) => (
                  <li key={t} className="flex items-center gap-2">
                    <Check />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div className="relative">
              <div aria-hidden className="absolute inset-x-6 top-10 -z-0 h-3/4 rounded-full bg-amber-200/40 blur-3xl" />
              <div className="relative">
                <TelaOrcamento />
              </div>
            </div>
          </div>
        </section>

        {/* 2. Problemas */}
        <Secao etiqueta="O dia a dia" titulo="Você conhece essa história?" fundo="bg-white">
          <div className="grid gap-6 md:grid-cols-3 md:gap-8">
            {[
              { i: "📝", t: "Orçamento no papel ou em mensagem solta", x: "O cliente perde ou não entende. Na hora de cobrar, ninguém lembra o que foi combinado." },
              { i: "🔌", t: "Material esquecido na conta", x: "Faltou o disjuntor, o conector, a fita. Quem paga a diferença é você." },
              { i: "💸", t: "Não saber quem ainda deve", x: "Entrada aqui, resto ali. Fica tudo na cabeça, e o dinheiro some." },
            ].map((c) => (
              <div key={c.t} className="rounded-3xl bg-slate-50 p-7 ring-1 ring-slate-200 sm:p-8">
                <span aria-hidden className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-3xl shadow-sm ring-1 ring-slate-200">
                  {c.i}
                </span>
                <h3 className="mt-6 text-xl font-bold leading-snug text-slate-900">{c.t}</h3>
                <p className="mt-3 text-base leading-relaxed text-slate-600">{c.x}</p>
              </div>
            ))}
          </div>
        </Secao>

        {/* 3. Como funciona */}
        <Secao id="como-funciona" etiqueta="Como funciona" titulo="Três passos, direto no celular" fundo="bg-slate-50" centro>
          <ol className="grid gap-6 md:grid-cols-3 md:gap-8">
            {[
              { t: "Escolha os serviços", x: "Toque no serviço e na dificuldade. O app já traz os materiais para você marcar." },
              { t: "Ajuste e coloque o cliente", x: "Mude quantidade e valor, escolha a forma de pagamento e coloque o nome do cliente." },
              { t: "Mande para o cliente", x: "Salve o PDF com o nome da sua empresa e envie pelo WhatsApp." },
            ].map((p, n) => (
              <li key={p.t} className="rounded-3xl bg-white p-7 text-center shadow-sm ring-1 ring-slate-200 sm:p-8">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blue-700 text-2xl font-black text-white">{n + 1}</span>
                <h3 className="mt-6 text-xl font-bold text-slate-900">{p.t}</h3>
                <p className="mt-3 text-base leading-relaxed text-slate-600">{p.x}</p>
              </li>
            ))}
          </ol>
        </Secao>

        {/* 4. Demonstração */}
        <Secao
          id="demonstracao"
          etiqueta="Teste agora"
          titulo="Monte um orçamento sem cadastro"
          subtitulo="Escolha um serviço, mude a quantidade e o valor, e veja o orçamento se formar."
          fundo="bg-white"
        >
          <Demonstracao />
        </Secao>

        {/* 5. Funcionalidades */}
        <Secao
          id="funcionalidades"
          etiqueta="O que o app faz"
          titulo="Tudo o que você precisa para orçar e cobrar"
          subtitulo="Sem planilha e sem caderno. Tudo no celular."
          fundo="bg-slate-50"
          centro
        >
          <div className="space-y-10 sm:space-y-14">
            <Funcionalidade
              icone="📄"
              titulo="Orçamento com cara de empresa"
              texto="PDF organizado, com o nome da sua empresa, os serviços e o total. Passa confiança e deixa tudo combinado."
              itens={["Itens detalhados ou só o valor fechado", "Pagamento à vista, com entrada ou parcelado", "Envio pelo WhatsApp com mensagem pronta"]}
              tela={<TelaOrcamento />}
            />
            <Funcionalidade
              invertido
              icone="💡"
              titulo="Seus preços prontos, em três faixas"
              texto="Preço para serviço simples, médio e complexo. Você ajusta uma vez e usa sempre."
              itens={["Catálogo de serviços elétricos já montado", "Materiais sugeridos para cada serviço", "Sua tabela de preços de materiais guardada"]}
              tela={<TelaMontar />}
            />
            <Funcionalidade
              icone="💰"
              titulo="Saiba quem pagou e quem deve"
              texto="Cliente aprovou, o valor entra no financeiro. Você vê quem pagou, quem deve e quanto falta."
              itens={["Aviso do que está atrasado", "Despesas e lucro de cada obra", "Recibo para o cliente"]}
              tela={<TelaFinanceiro />}
            />
            <Funcionalidade
              invertido
              icone="📅"
              titulo="Agenda que não deixa você esquecer"
              texto="Visitas e serviços com endereço e telefone. No dia, um toque para ligar, chamar no WhatsApp ou abrir o mapa."
              itens={["Mensagem de confirmação pronta", "Aviso no seu celular antes do horário", "Compromisso no calendário do celular"]}
              tela={<TelaAgenda />}
            />
          </div>

          {EM_BREVE.length > 0 && (
            <div className="mt-14 rounded-3xl border-2 border-dashed border-slate-300 bg-white p-7 sm:p-10">
              <h3 className="text-2xl font-bold text-slate-900">Em breve</h3>
              <ul className="mt-6 grid gap-6 sm:grid-cols-2">
                {EM_BREVE.map((e) => (
                  <li key={e.titulo}>
                    <p className="text-lg font-bold text-slate-900">{e.titulo}</p>
                    <p className="mt-1 text-base leading-relaxed text-slate-600">{e.texto}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Secao>

        {/* 6. Comparação */}
        <Secao etiqueta="Comparação" titulo="Papel e WhatsApp x OrçaSempre" fundo="bg-white" centro>
          {/* No celular: um cartão por assunto (a tabela não cabe). */}
          <ul className="space-y-4 sm:hidden">
            {COMPARACAO.map(([a, b, c]) => (
              <li key={a} className="rounded-3xl bg-slate-50 p-6 ring-1 ring-slate-200">
                <p className="text-lg font-bold text-slate-900">{a}</p>
                <div className="mt-4 space-y-3">
                  <p className="flex gap-3 text-base leading-relaxed text-slate-600">
                    <span aria-hidden className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-red-100 text-sm font-black text-red-700">✗</span>
                    <span>
                      <span className="sr-only">Papel e WhatsApp: </span>
                      {b}
                    </span>
                  </p>
                  <p className="flex gap-3 text-base font-semibold leading-relaxed text-slate-900">
                    <Check />
                    <span>
                      <span className="sr-only">OrçaSempre: </span>
                      {c}
                    </span>
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <div className="mx-auto hidden max-w-4xl overflow-hidden rounded-3xl ring-1 ring-slate-200 sm:block">
            <table className="w-full text-left text-base">
              <caption className="sr-only">Comparação entre fazer orçamento no papel ou WhatsApp e no OrçaSempre</caption>
              <thead>
                <tr>
                  <th scope="col" className="bg-slate-50 px-6 py-5">
                    <span className="sr-only">Assunto</span>
                  </th>
                  <th scope="col" className="bg-slate-50 px-6 py-5 text-lg font-bold text-slate-600">Papel e WhatsApp</th>
                  <th scope="col" className="bg-blue-700 px-6 py-5 text-lg font-bold text-white">OrçaSempre</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {COMPARACAO.map(([a, b, c]) => (
                  <tr key={a}>
                    <th scope="row" className="px-6 py-5 font-bold text-slate-900">{a}</th>
                    <td className="px-6 py-5 text-slate-600">{b}</td>
                    <td className="bg-blue-50/70 px-6 py-5 font-semibold text-slate-900">
                      <span className="flex items-center gap-3">
                        <Check />
                        {c}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Secao>

        {/* Depoimentos: só aparecem com relatos reais (src/lib/site.ts). */}
        {DEPOIMENTOS.length > 0 && (
          <Secao etiqueta="Depoimentos" titulo="Quem usa, conta" fundo="bg-slate-50" centro>
            <div className="grid gap-6 md:grid-cols-3">
              {DEPOIMENTOS.map((d) => (
                <figure key={d.nome + d.texto} className="rounded-3xl bg-white p-7 ring-1 ring-slate-200">
                  <blockquote className="text-base leading-relaxed text-slate-700">“{d.texto}”</blockquote>
                  <figcaption className="mt-5 font-bold text-slate-900">
                    {d.nome} <span className="font-normal text-slate-500">· {d.cidade}</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </Secao>
        )}

        {/* 7. Planos */}
        <Secao id="planos" etiqueta="Planos" titulo="Comece sem pagar" subtitulo="Assine só quando o app já estiver ajudando no seu dia." fundo="bg-slate-50" centro>
          <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-2 md:gap-8">
            <div className="flex flex-col rounded-3xl bg-white p-8 shadow-sm ring-1 ring-slate-200 sm:p-10">
              <h3 className="text-xl font-bold text-slate-900">Grátis</h3>
              <p className="mt-4 text-5xl font-black tracking-tight text-slate-900">R$ 0</p>
              <p className="mt-2 text-base text-slate-600">Para testar com clientes de verdade.</p>
              <div className="my-8 h-px bg-slate-200" />
              <div className="flex-1">
                <ListaCheck itens={[`${GRATIS_LIMITE} orçamentos`, "Agenda, financeiro e catálogo de preços", "Não pede cartão"]} />
                <p className="mt-5 text-sm leading-relaxed text-slate-500">Os orçamentos levam a marca “Feito com OrçaSempre”.</p>
              </div>
              <BotaoCadastro lugar="plano_gratis" texto="Começar grátis" className="mt-10 w-full" />
            </div>
            <div className="relative flex flex-col rounded-3xl bg-slate-900 p-8 text-white shadow-lg ring-2 ring-amber-400 sm:p-10">
              <h3 className="text-xl font-bold">Assinatura</h3>
              <p className="mt-4 text-5xl font-black tracking-tight">
                {MENSAL}
                <span className="text-xl font-semibold text-slate-400">/mês</span>
              </p>
              <p className="mt-2 text-base text-slate-300">Pagamento por Pix.</p>
              <div className="mt-6 rounded-2xl bg-white/10 p-4 ring-1 ring-amber-400/60">
                <p className="flex flex-wrap items-center gap-2 text-base font-bold text-white">
                  Ou pague por ano
                  <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-sm text-slate-900">{DESCONTO_ANUAL_PERCENTUAL}% de desconto</span>
                </p>
                <p className="mt-2 text-2xl font-black">
                  {ANUAL}
                  <span className="text-base font-semibold text-slate-300">/ano</span>
                </p>
                <p className="mt-1 text-sm text-slate-300">
                  Sai por {formatarDinheiro(ANUAL_POR_MES_CENTAVOS)} por mês. Economia de {formatarDinheiro(ECONOMIA_ANUAL_CENTAVOS)} no ano.
                </p>
              </div>
              <div className="my-8 h-px bg-slate-700" />
              <div className="flex-1">
                <ListaCheck
                  claro
                  itens={["Orçamentos sem limite, a partir do sexto", "Sem a marca “Feito com OrçaSempre” nos novos orçamentos", "Cancela quando quiser, pelo app"]}
                />
              </div>
              <BotaoCadastro lugar="plano_assinatura" texto="Criar conta e testar grátis" claro className="mt-10 w-full" />
            </div>
          </div>
          <div className="mx-auto mt-10 flex max-w-4xl items-start gap-4 rounded-3xl bg-amber-50 p-6 ring-1 ring-amber-200 sm:items-center sm:p-8">
            <span aria-hidden className="text-3xl">💡</span>
            <p className="text-lg font-semibold leading-relaxed text-amber-950">
              Sem assinatura, você só deixa de criar novos orçamentos. O resto continua funcionando.
            </p>
          </div>
        </Secao>

        {/* 8. Perguntas */}
        <Secao id="perguntas" etiqueta="Dúvidas" titulo="Perguntas frequentes" fundo="bg-white" centro>
          <div className="mx-auto max-w-3xl space-y-4">
            {PERGUNTAS.map((q) => (
              <details key={q.p} className="group rounded-2xl bg-slate-50 ring-1 ring-slate-200 open:bg-white open:shadow-sm">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 px-6 py-5 text-lg font-bold text-slate-900 [&::-webkit-details-marker]:hidden">
                  {q.p}
                  <span
                    aria-hidden
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xl text-blue-800 transition group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="px-6 pb-6 text-base leading-relaxed text-slate-600">{q.r}</p>
              </details>
            ))}
          </div>
          {whatsapp && (
            <p className="mt-10 text-center text-base text-slate-600">
              Ficou alguma dúvida?{" "}
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="font-semibold text-blue-700 underline">
                Fale com a gente no WhatsApp
              </a>
            </p>
          )}
        </Secao>

        {/* 9. Chamada final */}
        <section className="px-5 pb-20 sm:px-8 sm:pb-28">
          <div className="mx-auto max-w-6xl rounded-[2rem] bg-blue-800 px-6 py-16 text-center text-white sm:px-12 sm:py-20">
            <h2 className="mx-auto max-w-2xl text-[2rem] font-black leading-[1.15] sm:text-[2.6rem]">Seu próximo orçamento pode sair hoje.</h2>
            <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-blue-100">
              Crie a conta em um minuto e faça os {GRATIS_LIMITE} primeiros sem pagar.
            </p>
            <BotaoCadastro lugar="chamada_final" claro className="mt-10 w-full sm:w-auto" />
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800 bg-slate-900 px-5 py-14 text-slate-400 sm:px-8">
        <div className="mx-auto grid max-w-6xl gap-10 sm:grid-cols-[1.5fr_1fr_1fr]">
          <div>
            <p className="text-xl font-bold text-white">
              <span aria-hidden>⚡ </span>Orça<span className="text-amber-400">Sempre</span>
            </p>
            <p className="mt-3 max-w-xs text-base leading-relaxed">Orçamentos e gestão para eletricistas. Brasília/DF.</p>
          </div>
          <nav aria-label="Contato">
            <p className="text-sm font-bold uppercase tracking-[0.14em] text-slate-300">Contato</p>
            <ul className="mt-4 space-y-3 text-base">
              {whatsapp && (
                <li>
                  <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="hover:text-white hover:underline">
                    WhatsApp
                  </a>
                </li>
              )}
              <li>
                <Link href="/sobre" className="hover:text-white hover:underline">Dados da empresa</Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-white hover:underline">Entrar no app</Link>
              </li>
            </ul>
          </nav>
          <nav aria-label="Documentos">
            <p className="text-sm font-bold uppercase tracking-[0.14em] text-slate-300">Documentos</p>
            <ul className="mt-4 space-y-3 text-base">
              <li>
                <Link href="/termos" className="hover:text-white hover:underline">Termos de Uso</Link>
              </li>
              <li>
                <Link href="/privacidade" className="hover:text-white hover:underline">Política de Privacidade</Link>
              </li>
              <li>
                <Link href="/cancelamento" className="hover:text-white hover:underline">Cancelamento</Link>
              </li>
            </ul>
          </nav>
        </div>
      </footer>

      {whatsapp && (
        <a
          href={whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Tirar dúvidas pelo WhatsApp"
          className="fixed bottom-24 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-2xl text-white shadow-lg hover:bg-emerald-700 sm:bottom-6"
        >
          <span aria-hidden>💬</span>
        </a>
      )}

      <BarraFixaCelular />
    </div>
  );
}
