"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { StatusCobranca } from "@/lib/financeiro/financeiro";
import { ROTULO_STATUS } from "@/lib/financeiro/financeiro";
import { aprovarOrcamento, desfazerAprovacao } from "./actions";

const ABAS = [
  { href: "/painel/financeiro", rotulo: "Resumo" },
  { href: "/painel/financeiro/receber", rotulo: "A receber" },
  { href: "/painel/financeiro/despesas", rotulo: "Despesas" },
  { href: "/painel/financeiro/obras", rotulo: "Obras" },
];

// Abas internas do financeiro.
export function AbasFinanceiro() {
  const pathname = usePathname();
  return (
    <nav aria-label="Financeiro" className="grid grid-cols-4 rounded-lg bg-slate-200 p-1 text-[0.9rem] font-semibold leading-tight">
      {ABAS.map((a) => {
        const ativa = a.href === "/painel/financeiro" ? pathname === a.href : pathname?.startsWith(a.href);
        return (
          <Link
            key={a.href}
            href={a.href}
            aria-current={ativa ? "page" : undefined}
            className={`flex min-h-11 items-center justify-center rounded-md px-0.5 text-center ${ativa ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}
          >
            {a.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}

const CORES_STATUS: Record<StatusCobranca, string> = {
  pago: "bg-green-100 text-green-800",
  parcial: "bg-amber-100 text-amber-900",
  pendente: "bg-slate-100 text-slate-700",
  atrasado: "bg-red-600 text-white",
};

export function SeloCobranca({ status }: { status: StatusCobranca }) {
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${CORES_STATUS[status]}`}>{ROTULO_STATUS[status]}</span>;
}

// "Cliente aprovou": o orçamento vira cobrança no financeiro. Também desfaz (se nada foi pago).
export function BotaoAprovar({ id, aprovado, compacto = false }: { id: string; aprovado: boolean; compacto?: boolean }) {
  const router = useRouter();
  const [erro, setErro] = useState("");
  const [ocupado, iniciar] = useTransition();

  function aprovar() {
    iniciar(async () => {
      const r = await aprovarOrcamento(id);
      if (r.ok) {
        setErro("");
        router.refresh();
      } else setErro(r.mensagem);
    });
  }

  function desfazer() {
    if (!window.confirm("Desfazer a aprovação? As cobranças deste orçamento saem do financeiro.")) return;
    iniciar(async () => {
      const r = await desfazerAprovacao(id);
      if (r.ok) {
        setErro("");
        router.refresh();
      } else setErro(r.mensagem);
    });
  }

  return (
    <div className="space-y-1">
      {aprovado ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-green-100 px-3 py-1 text-sm font-semibold text-green-800">✓ Aprovado pelo cliente</span>
          <Link href="/painel/financeiro/receber" className="text-sm font-medium text-blue-700 hover:underline">
            Ver cobranças →
          </Link>
          <button type="button" onClick={desfazer} disabled={ocupado} className="min-h-11 rounded-lg px-2 text-sm text-slate-600 hover:bg-slate-100">
            Desfazer
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={aprovar}
          disabled={ocupado}
          className={`min-h-12 rounded-lg bg-green-700 px-4 font-semibold text-white hover:bg-green-800 disabled:cursor-wait disabled:opacity-60 ${compacto ? "" : "w-full"}`}
        >
          {ocupado ? "Aprovando..." : "✓ Cliente aprovou"}
        </button>
      )}
      {erro && (
        <p role="alert" className="text-sm text-red-700">
          {erro}
        </p>
      )}
    </div>
  );
}

// Aviso quando o SQL do financeiro ainda não foi rodado.
export function AvisoSemSql() {
  return (
    <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
      Falta rodar o arquivo <strong>008_financeiro.sql</strong> no Supabase (depois do 007). Sem ele, o financeiro não funciona.
    </p>
  );
}
