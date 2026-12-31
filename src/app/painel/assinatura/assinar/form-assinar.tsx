"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { inputBase } from "@/components/controles";
import { conferirPagador, mascararPagador, type ErrosPagador } from "@/lib/assinatura/pagador";
import { ACEITA_CARTAO, ANUAL_POR_MES_CENTAVOS, DESCONTO_ANUAL_PERCENTUAL, ECONOMIA_ANUAL_CENTAVOS, PERIODOS, type Periodo } from "@/lib/assinatura/plano";
import { formatarDinheiro } from "@/lib/orcamento/calculos";
import { assinar } from "../actions";

type Forma = "cartao" | "pix";

// Sem cartão (ACEITA_CARTAO = false), só aparece o Pix.
const TODAS_FORMAS: Record<Periodo, { valor: Forma; icone: string; titulo: string; texto: string }[]> = {
  mensal: [
    { valor: "cartao", icone: "💳", titulo: "Cartão de crédito", texto: "Renova sozinho todo mês" },
    { valor: "pix", icone: "⚡", titulo: "Pix", texto: "Uma cobrança nova todo mês, com link no app" },
  ],
  anual: [
    { valor: "cartao", icone: "💳", titulo: "Cartão de crédito", texto: "Cobrado de uma vez, renova a cada ano" },
    { valor: "pix", icone: "⚡", titulo: "Pix", texto: "Um Pix por ano, com link no app" },
  ],
};

const FORMAS: Record<Periodo, { valor: Forma; icone: string; titulo: string; texto: string }[]> = {
  mensal: TODAS_FORMAS.mensal.filter((f) => ACEITA_CARTAO || f.valor === "pix"),
  anual: TODAS_FORMAS.anual.filter((f) => ACEITA_CARTAO || f.valor === "pix"),
};

const OPCOES_PERIODO: { valor: Periodo; titulo: string; preco: string; detalhe: string; selo?: string }[] = [
  { valor: "mensal", titulo: "Mensal", preco: `${formatarDinheiro(PERIODOS.mensal.centavos)}/mês`, detalhe: "Paga mês a mês" },
  {
    valor: "anual",
    titulo: "Anual",
    preco: `${formatarDinheiro(PERIODOS.anual.centavos)}/ano`,
    detalhe: `Sai por ${formatarDinheiro(ANUAL_POR_MES_CENTAVOS)} por mês. Economia de ${formatarDinheiro(ECONOMIA_ANUAL_CENTAVOS)} no ano`,
    selo: `${DESCONTO_ANUAL_PERCENTUAL}% de desconto`,
  },
];

// Formulário da assinatura. Não tem campo de cartão: o cartão é digitado na página do Asaas.
// trocaDe: quem já assina e está em dia pode mudar de período; a nova cobrança só vem quando o período pago acabar.
export function FormAssinar({
  inicial,
  periodoInicial = "mensal",
  trocaDe,
  pagoAte,
}: {
  inicial: { nome: string; email: string; documento: string };
  periodoInicial?: Periodo;
  trocaDe?: Periodo;
  pagoAte?: string | null;
}) {
  const router = useRouter();
  const [periodo, setPeriodo] = useState<Periodo>(periodoInicial);
  const [forma, setForma] = useState<Forma>(ACEITA_CARTAO ? "cartao" : "pix");
  const [nome, setNome] = useState(inicial.nome);
  const [email, setEmail] = useState(inicial.email);
  const [documento, setDocumento] = useState(inicial.documento ? mascararPagador(inicial.documento) : "");
  const [erros, setErros] = useState<ErrosPagador>({});
  const [mensagem, setMensagem] = useState<string>();
  const [enviando, iniciar] = useTransition();

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const conferido = conferirPagador({ nome, email, documento });
    setErros(conferido.erros);
    if (Object.keys(conferido.erros).length) {
      setMensagem("Confira os campos destacados.");
      return;
    }
    setMensagem(undefined);
    iniciar(async () => {
      const r = await assinar({ nome, email, documento, forma, periodo });
      if (r.ok) router.push(r.destino);
      else {
        setErros(r.erros ?? {});
        setMensagem(r.mensagem);
      }
    });
  }

  const campo = (erro?: string) => `${inputBase} ${erro ? "border-red-500" : "border-slate-300"}`;

  return (
    <form onSubmit={enviar} className="space-y-6 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200" noValidate>
      <fieldset className="space-y-2">
        <legend className="mb-1 font-semibold text-slate-900">Qual plano?</legend>
        <div className="grid gap-2 sm:grid-cols-2" role="radiogroup">
          {OPCOES_PERIODO.map((p) => {
            const ativa = periodo === p.valor;
            const atual = trocaDe === p.valor;
            return (
              <button
                key={p.valor}
                type="button"
                role="radio"
                aria-checked={ativa}
                disabled={atual}
                onClick={() => setPeriodo(p.valor)}
                className={`relative flex min-h-20 flex-col justify-center rounded-xl border-2 p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  ativa ? "border-blue-700 bg-blue-50" : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                {p.selo && (
                  <span className="absolute -top-3 right-3 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-bold text-slate-900">{p.selo}</span>
                )}
                <span className="font-semibold text-slate-900">
                  {p.titulo} {ativa && "✓"} {atual && <span className="text-sm font-normal text-slate-600">(seu plano atual)</span>}
                </span>
                <span className="text-lg font-bold text-slate-900">{p.preco}</span>
                <span className="text-sm text-slate-600">{p.detalhe}</span>
              </button>
            );
          })}
        </div>
        {trocaDe && trocaDe !== periodo && pagoAte && (
          <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-900">
            Você continua no plano atual até {pagoAte.split("-").reverse().join("/")}. A primeira cobrança do plano {PERIODOS[periodo].rotulo.toLowerCase()} vem nesse dia.
          </p>
        )}
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-1 font-semibold text-slate-900">Como você quer pagar?</legend>
        <div className="grid gap-2 sm:grid-cols-2" role="radiogroup">
          {FORMAS[periodo].map((f) => {
            const ativa = forma === f.valor;
            return (
              <button
                key={f.valor}
                type="button"
                role="radio"
                aria-checked={ativa}
                onClick={() => setForma(f.valor)}
                className={`flex min-h-16 items-center gap-3 rounded-xl border-2 p-3 text-left transition ${
                  ativa ? "border-blue-700 bg-blue-50" : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <span className="text-2xl" aria-hidden>
                  {f.icone}
                </span>
                <span>
                  <span className="block font-semibold text-slate-900">
                    {f.titulo} {ativa && "✓"}
                  </span>
                  <span className="block text-sm text-slate-600">{f.texto}</span>
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="space-y-3">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Nome completo (ou da empresa)</span>
          <input value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" className={campo(erros.nome)} />
          {erros.nome && <span className="mt-1 block text-sm text-red-700">{erros.nome}</span>}
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">E-mail</span>
          <input
            type="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            className={campo(erros.email)}
          />
          {erros.email && <span className="mt-1 block text-sm text-red-700">{erros.email}</span>}
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">CPF ou CNPJ</span>
          <input
            value={documento}
            onChange={(e) => setDocumento(mascararPagador(e.target.value))}
            inputMode="text"
            placeholder="000.000.000-00"
            className={campo(erros.documento)}
          />
          {erros.documento && <span className="mt-1 block text-sm text-red-700">{erros.documento}</span>}
        </label>
      </div>

      {mensagem && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800">
          {mensagem}
        </p>
      )}

      <div className="space-y-2">
        <button
          type="submit"
          disabled={enviando}
          className="flex min-h-14 w-full items-center justify-center rounded-xl bg-blue-700 text-lg font-semibold text-white hover:bg-blue-800 disabled:cursor-wait disabled:opacity-70"
        >
          {enviando
            ? "Preparando o pagamento..."
            : `${trocaDe ? "Mudar para o" : "Assinar o"} ${PERIODOS[periodo].rotulo.toLowerCase()} — ${formatarDinheiro(PERIODOS[periodo].centavos)}/${periodo === "anual" ? "ano" : "mês"}`}
        </button>
        <p className="text-center text-sm text-slate-600">
          {periodo === "anual"
            ? "Renovação anual. Cancele quando quiser: depois dos 7 dias, devolvemos o valor dos meses não usados, descontando os usados pelo preço do mensal."
            : "Renovação mensal. Cancele quando quiser."}
        </p>
        <p className="text-center text-xs text-slate-600">
          Ao assinar, você concorda com os{" "}
          <a href="/termos" target="_blank" rel="noopener noreferrer" className="font-medium text-blue-700 underline">
            Termos de Uso
          </a>{" "}
          e as{" "}
          <a href="/cancelamento" target="_blank" rel="noopener noreferrer" className="font-medium text-blue-700 underline">
            Regras de Cancelamento
          </a>
          . Até 7 dias depois da primeira assinatura, você pode pedir o reembolso integral.
        </p>
        <p className="text-center text-xs text-slate-600">
          🔒 O pagamento é feito na página segura do Asaas. O OrçaSempre não vê nem guarda {ACEITA_CARTAO ? "dados do seu cartão" : "seus dados bancários"}.
        </p>
      </div>
    </form>
  );
}
