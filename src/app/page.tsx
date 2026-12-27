import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/ui";
import { GRATIS_LIMITE } from "@/lib/assinatura/plano";
import { DEPOIMENTOS, EM_BREVE, SITE_URL, linkWhatsAppDuvidas } from "@/lib/site";
import { BarraFixaCelular, BotaoCadastro } from "./_site/botao-cadastro";
import { Demonstracao } from "./_site/demonstracao";
import { TelaAgenda, TelaFinanceiro, TelaMontar, TelaOrcamento } from "./_site/telas";

// Site de vendas (página inicial). Quem já está logado é levado ao painel pelo proxy.

const TITULO = "OrçaFácil: aplicativo de orçamento para eletricista";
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
    siteName: "OrçaFácil",
    title: "OrçaFácil: orçamento profissional na mão do cliente",
    description: "Monte o orçamento no celular e mande em PDF pelo WhatsApp. Os 5 primeiros são grátis.",
  },
  twitter: { card: "summary_large_image" },
};

const PERGUNTAS = [
  {
    p: "Preciso pagar para testar?",
    r: `Não. Você cria a conta e faz ${GRATIS_LIMITE} orçamentos sem pagar nada. O cadastro não pede cartão.`,
  },
  {
    p: `O que acontece depois dos ${GRATIS_LIMITE} orçamentos?`,
    r: "Você só deixa de criar orçamentos novos. Os orçamentos que já fez, a agenda, o financeiro e os seus preços continuam funcionando. Para voltar a criar, é só assinar por R$ 39,99 por mês.",
  },
  {
    p: "Funciona no celular?",
    r: "Sim. Foi feito para o celular: abre no navegador (Chrome ou Safari), sem instalar nada. Também funciona no computador.",
  },
  {
    p: "Como cancelo?",
    r: "No próprio app: Meu negócio → Minha assinatura → Cancelar assinatura. Não tem multa nem fidelidade. Você continua usando até o fim do mês já pago. Nos 7 primeiros dias depois do primeiro pagamento, dá para pedir o dinheiro de volta.",
  },
  {
    p: "Meus dados ficam seguros?",
    r: "Cada conta só enxerga os próprios orçamentos, clientes e valores. O pagamento é feito na página do Asaas: o OrçaFácil não vê nem guarda os dados do seu cartão. E você pode pedir a exclusão dos seus dados pelo app quando quiser.",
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

function Secao({ id, titulo, subtitulo, children, fundo = "" }: { id?: string; titulo: string; subtitulo?: string; children: React.ReactNode; fundo?: string }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-titulo` : undefined} className={`px-4 py-14 sm:py-20 ${fundo}`}>
      <div className="mx-auto max-w-5xl">
        <h2 id={id ? `${id}-titulo` : undefined} className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">
          {titulo}
        </h2>
        {subtitulo && <p className="mt-3 max-w-2xl text-lg text-slate-700">{subtitulo}</p>}
        <div className="mt-8">{children}</div>
      </div>
    </section>
  );
}

function Funcionalidade({ titulo, texto, itens, tela, invertido = false }: { titulo: string; texto: string; itens: string[]; tela: React.ReactNode; invertido?: boolean }) {
  return (
    <div className="grid items-center gap-8 md:grid-cols-2">
      <div className={invertido ? "md:order-2" : ""}>
        <h3 className="text-2xl font-bold text-slate-900">{titulo}</h3>
        <p className="mt-2 text-lg text-slate-700">{texto}</p>
        <ul className="mt-4 space-y-2">
          {itens.map((i) => (
            <li key={i} className="flex gap-2 text-base text-slate-800">
              <span aria-hidden className="mt-0.5 font-bold text-blue-700">✓</span>
              {i}
            </li>
          ))}
        </ul>
      </div>
      <div className={invertido ? "md:order-1" : ""}>{tela}</div>
    </div>
  );
}

export default function SiteDeVendas() {
  const whatsapp = linkWhatsAppDuvidas();

  const dadosEstruturados = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "OrçaFácil",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web, Android, iOS",
      description: DESCRICAO,
      url: SITE_URL,
      offers: [
        { "@type": "Offer", name: "Grátis", price: "0", priceCurrency: "BRL" },
        { "@type": "Offer", name: "Assinatura mensal", price: "39.99", priceCurrency: "BRL" },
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

      {/* Topo */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link href="/" aria-label="OrçaFácil, página inicial">
            <Logo />
          </Link>
          <nav className="flex items-center gap-2" aria-label="Principal">
            <a href="#planos" className="hidden rounded-lg px-3 py-2 text-base font-medium text-slate-700 hover:bg-slate-100 md:inline-block">
              Planos
            </a>
            <a href="#perguntas" className="hidden rounded-lg px-3 py-2 text-base font-medium text-slate-700 hover:bg-slate-100 md:inline-block">
              Dúvidas
            </a>
            <Link href="/login" className="inline-flex min-h-11 items-center rounded-lg px-3 text-base font-semibold text-blue-700 hover:bg-blue-50">
              Entrar
            </Link>
            <span className="hidden sm:inline-flex">
              <BotaoCadastro lugar="topo_menu" texto="Começar grátis" pequeno />
            </span>
          </nav>
        </div>
      </header>

      <main id="conteudo">
        {/* 1. Hero */}
        <section className="overflow-hidden bg-gradient-to-b from-blue-50 to-white px-4 pb-14 pt-10 sm:pb-20 sm:pt-16">
          <div className="mx-auto grid max-w-5xl items-center gap-10 md:grid-cols-[1.15fr_1fr]">
            <div>
              <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-900">
                <span aria-hidden>⚡</span> Feito para eletricista autônomo
              </p>
              <h1 className="text-4xl font-black leading-tight tracking-tight text-slate-900 sm:text-5xl">
                Orçamento profissional na mão do cliente, sem perder a noite fazendo conta.
              </h1>
              <p className="mt-5 text-xl text-slate-700">
                Monte o orçamento no celular, com os seus preços, e mande em PDF pelo WhatsApp ainda na casa do cliente.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <BotaoCadastro lugar="topo" className="w-full sm:w-auto" />
              </div>
              <p className="mt-3 text-base text-slate-600">
                {GRATIS_LIMITE} orçamentos grátis · Não pede cartão · Funciona no celular
              </p>
            </div>
            <TelaOrcamento />
          </div>
        </section>

        {/* 2. Problemas */}
        <Secao titulo="Você conhece essa história?" fundo="bg-white">
          <div className="grid gap-4 md:grid-cols-3">
            {[
              { i: "📝", t: "Orçamento no papel ou em mensagem solta", x: "O cliente perde, não entende e fica com cara de serviço amador. Na hora de cobrar, ninguém lembra o que foi combinado." },
              { i: "🔌", t: "Material esquecido na conta", x: "Faltou o disjuntor, o conector, a fita. Você só percebe depois, e aí o lucro sai do seu bolso." },
              { i: "💸", t: "Não saber quem ainda deve", x: "Entrada aqui, resto ali, um que pagou metade. Fica tudo na cabeça ou no caderno, e dinheiro some." },
            ].map((c) => (
              <div key={c.t} className="rounded-2xl bg-slate-50 p-6 ring-1 ring-slate-200">
                <span aria-hidden className="text-4xl">{c.i}</span>
                <h3 className="mt-3 text-xl font-bold text-slate-900">{c.t}</h3>
                <p className="mt-2 text-base text-slate-700">{c.x}</p>
              </div>
            ))}
          </div>
        </Secao>

        {/* 3. Como funciona */}
        <Secao id="como-funciona" titulo="Como funciona" subtitulo="Três passos, direto no celular." fundo="bg-slate-50">
          <ol className="grid gap-4 md:grid-cols-3">
            {[
              { t: "Escolha os serviços", x: "Toque nos serviços do catálogo e na dificuldade. O app já traz os materiais de cada serviço para você marcar." },
              { t: "Ajuste e coloque o cliente", x: "Mude quantidade e valor, escolha como o cliente vai pagar e coloque o nome e o WhatsApp dele." },
              { t: "Mande para o cliente", x: "Salve o PDF com o nome da sua empresa e envie pelo WhatsApp. A mensagem já vai pronta." },
            ].map((p, n) => (
              <li key={p.t} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-700 text-2xl font-black text-white">{n + 1}</span>
                <h3 className="mt-4 text-xl font-bold text-slate-900">{p.t}</h3>
                <p className="mt-2 text-base text-slate-700">{p.x}</p>
              </li>
            ))}
          </ol>
        </Secao>

        {/* 4. Demonstração */}
        <Secao
          id="demonstracao"
          titulo="Experimente agora, sem cadastro"
          subtitulo="Escolha um serviço, mude a quantidade e o valor, e veja o orçamento se formar."
          fundo="bg-white"
        >
          <Demonstracao />
        </Secao>

        {/* 5. Funcionalidades */}
        <Secao id="funcionalidades" titulo="O que o OrçaFácil faz por você" fundo="bg-slate-50">
          <div className="space-y-16">
            <Funcionalidade
              titulo="Orçamento com cara de empresa"
              texto="O cliente recebe um PDF organizado, com o nome da sua empresa, os serviços, o total e a forma de pagamento. Passa confiança e fica registrado o que foi combinado."
              itens={["Itens detalhados ou só o valor fechado", "Pagamento à vista, com entrada ou parcelado", "Envio pelo WhatsApp com mensagem pronta"]}
              tela={<TelaOrcamento />}
            />
            <Funcionalidade
              invertido
              titulo="Seus preços prontos, em três faixas"
              texto="Cada serviço tem preço para trabalho simples, médio e complexo. Você ajusta uma vez e usa sempre. E o app lembra os materiais de cada serviço, para nada ficar de fora da conta."
              itens={["Catálogo de serviços elétricos já montado", "Materiais sugeridos para o serviço escolhido", "Sua tabela de preços de materiais guardada"]}
              tela={<TelaMontar />}
            />
            <Funcionalidade
              titulo="Saiba quem pagou e quem deve"
              texto="Quando o cliente aprova, o valor entra no financeiro. Você vê na hora quem já pagou, quem está devendo e quanto falta, com aviso do que está atrasado."
              itens={["Contas a receber com o que falta de cada cliente", "Despesas e lucro de cada obra", "Recibo para o cliente"]}
              tela={<TelaFinanceiro />}
            />
            <Funcionalidade
              invertido
              titulo="Agenda que não deixa você esquecer"
              texto="Marque visitas e serviços com endereço e telefone. No dia, um toque para ligar, chamar no WhatsApp ou abrir o mapa."
              itens={["Mensagem de confirmação pronta para o cliente", "Aviso no seu celular antes do compromisso", "Coloca o compromisso no calendário do celular"]}
              tela={<TelaAgenda />}
            />
          </div>

          {EM_BREVE.length > 0 && (
            <div className="mt-16 rounded-2xl border-2 border-dashed border-slate-300 bg-white p-6">
              <h3 className="text-xl font-bold text-slate-900">Em breve</h3>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {EM_BREVE.map((e) => (
                  <li key={e.titulo} className="text-base text-slate-700">
                    <strong className="text-slate-900">{e.titulo}:</strong> {e.texto}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Secao>

        {/* 6. Comparação */}
        <Secao titulo="Papel e WhatsApp x OrçaFácil" fundo="bg-white">
          {/* No celular: um cartão por assunto (a tabela não cabe). */}
          <ul className="space-y-3 sm:hidden">
            {COMPARACAO.map(([a, b, c]) => (
              <li key={a} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                <p className="text-lg font-bold text-slate-900">{a}</p>
                <p className="mt-2 text-base text-slate-700">
                  <span className="font-semibold">Papel e WhatsApp:</span> <span aria-hidden className="text-red-600">✗</span> {b}
                </p>
                <p className="mt-1 rounded-lg bg-blue-50 p-2 text-base font-semibold text-slate-900">
                  OrçaFácil: <span aria-hidden className="text-blue-700">✓</span> {c}
                </p>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-hidden rounded-2xl ring-1 ring-slate-200 sm:block">
            <table className="w-full text-left text-base">
              <caption className="sr-only">Comparação entre fazer orçamento no papel ou WhatsApp e no OrçaFácil</caption>
              <thead className="bg-slate-900 text-white">
                <tr>
                  <th scope="col" className="p-3 sm:p-4">
                    <span className="sr-only">Assunto</span>
                  </th>
                  <th scope="col" className="p-3 sm:p-4">Papel e WhatsApp</th>
                  <th scope="col" className="bg-blue-700 p-3 sm:p-4">OrçaFácil</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {COMPARACAO.map(([a, b, c]) => (
                  <tr key={a} className="align-top">
                    <th scope="row" className="bg-slate-50 p-3 font-bold text-slate-900 sm:p-4">{a}</th>
                    <td className="p-3 text-slate-700 sm:p-4">
                      <span aria-hidden className="mr-1 text-red-600">✗</span>
                      {b}
                    </td>
                    <td className="bg-blue-50/60 p-3 font-semibold text-slate-900 sm:p-4">
                      <span aria-hidden className="mr-1 text-blue-700">✓</span>
                      {c}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Secao>

        {/* Depoimentos: só aparecem com relatos reais (src/lib/site.ts). */}
        {DEPOIMENTOS.length > 0 && (
          <Secao titulo="Quem usa, conta" fundo="bg-slate-50">
            <div className="grid gap-4 md:grid-cols-3">
              {DEPOIMENTOS.map((d) => (
                <figure key={d.nome + d.texto} className="rounded-2xl bg-white p-6 ring-1 ring-slate-200">
                  <blockquote className="text-base text-slate-800">“{d.texto}”</blockquote>
                  <figcaption className="mt-3 font-bold text-slate-900">
                    {d.nome} <span className="font-normal text-slate-600">· {d.cidade}</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </Secao>
        )}

        {/* 7. Planos */}
        <Secao id="planos" titulo="Planos" subtitulo="Comece sem pagar. Assine só quando o app já estiver ajudando." fundo="bg-slate-50">
          <div className="grid gap-5 md:grid-cols-2">
            <div className="flex flex-col rounded-2xl bg-white p-6 ring-1 ring-slate-200 sm:p-8">
              <h3 className="text-2xl font-bold text-slate-900">Grátis</h3>
              <p className="mt-2 text-4xl font-black text-slate-900">R$ 0</p>
              <ul className="mt-5 flex-1 space-y-2 text-base text-slate-800">
                <li>✓ {GRATIS_LIMITE} orçamentos</li>
                <li>✓ Agenda, financeiro e catálogo de preços</li>
                <li>✓ Não pede cartão</li>
                <li className="text-slate-600">• Os orçamentos levam a marca “Feito com OrçaFácil”</li>
              </ul>
              <BotaoCadastro lugar="plano_gratis" texto="Começar grátis" className="mt-6 w-full" />
            </div>
            <div className="flex flex-col rounded-2xl bg-slate-900 p-6 text-white ring-2 ring-amber-400 sm:p-8">
              <h3 className="text-2xl font-bold">Assinatura</h3>
              <p className="mt-2 text-4xl font-black">
                R$ 39,99<span className="text-xl font-semibold text-slate-300">/mês</span>
              </p>
              <ul className="mt-5 flex-1 space-y-2 text-base text-slate-100">
                <li>✓ Orçamentos sem limite, a partir do sexto</li>
                <li>✓ Sem a marca “Feito com OrçaFácil” nos novos orçamentos</li>
                <li>✓ Cartão de crédito ou Pix</li>
                <li>✓ Cancela quando quiser, pelo app</li>
              </ul>
              <BotaoCadastro lugar="plano_assinatura" texto="Criar conta e testar grátis" claro className="mt-6 w-full" />
            </div>
          </div>
          <p className="mt-6 rounded-2xl bg-amber-50 p-5 text-center text-lg font-semibold text-amber-950 ring-1 ring-amber-200">
            Sem assinatura, você só deixa de criar novos orçamentos. O resto continua funcionando.
          </p>
        </Secao>

        {/* 8. Perguntas */}
        <Secao id="perguntas" titulo="Perguntas frequentes" fundo="bg-white">
          <div className="space-y-3">
            {PERGUNTAS.map((q) => (
              <details key={q.p} className="group rounded-2xl bg-slate-50 ring-1 ring-slate-200 open:bg-white">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-lg font-bold text-slate-900">
                  {q.p}
                  <span aria-hidden className="text-2xl text-blue-700 transition group-open:rotate-45">+</span>
                </summary>
                <p className="px-5 pb-5 text-base text-slate-700">{q.r}</p>
              </details>
            ))}
          </div>
          {whatsapp && (
            <p className="mt-6 text-base text-slate-700">
              Ficou alguma dúvida?{" "}
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="font-semibold text-blue-700 underline">
                Fale com a gente no WhatsApp
              </a>
              .
            </p>
          )}
        </Secao>

        {/* 9. Chamada final */}
        <section className="bg-blue-800 px-4 py-16 text-center text-white sm:py-20">
          <div className="mx-auto max-w-2xl">
            <h2 className="text-3xl font-black sm:text-4xl">Seu próximo orçamento pode sair hoje.</h2>
            <p className="mt-3 text-lg text-blue-100">Crie a conta em um minuto e faça os {GRATIS_LIMITE} primeiros sem pagar.</p>
            <BotaoCadastro lugar="chamada_final" claro className="mt-8 w-full sm:w-auto" />
          </div>
        </section>
      </main>

      <footer className="bg-slate-900 px-4 py-10 text-slate-300">
        <div className="mx-auto flex max-w-5xl flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xl font-bold text-white">
              <span aria-hidden>⚡ </span>Orça<span className="text-amber-400">Fácil</span>
            </p>
            <p className="mt-1 text-base">Orçamentos e gestão para eletricistas. Brasília/DF.</p>
          </div>
          <nav aria-label="Rodapé" className="flex flex-col gap-1 text-base">
            {whatsapp && (
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="py-1.5 hover:text-white hover:underline">
                Contato pelo WhatsApp
              </a>
            )}
            <Link href="/sobre" className="py-1.5 hover:text-white hover:underline">Contato e dados da empresa</Link>
            <Link href="/termos" className="py-1.5 hover:text-white hover:underline">Termos de Uso</Link>
            <Link href="/privacidade" className="py-1.5 hover:text-white hover:underline">Política de Privacidade</Link>
            <Link href="/cancelamento" className="py-1.5 hover:text-white hover:underline">Cancelamento</Link>
            <Link href="/login" className="py-1.5 hover:text-white hover:underline">Entrar</Link>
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
