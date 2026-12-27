"use client";

import Link from "next/link";
import { medir } from "@/lib/medicao";

export const TEXTO_BOTAO = "Criar meu primeiro orçamento grátis";

// Botão principal do site: sempre leva ao cadastro e registra de onde veio o clique.
export function BotaoCadastro({
  lugar,
  texto = TEXTO_BOTAO,
  claro = false,
  pequeno = false,
  className = "",
}: {
  lugar: string;
  texto?: string;
  claro?: boolean;
  pequeno?: boolean;
  className?: string;
}) {
  const cores = claro
    ? "bg-amber-400 text-slate-900 hover:bg-amber-300 focus-visible:outline-amber-300"
    : "bg-blue-700 text-white hover:bg-blue-800 focus-visible:outline-blue-700";
  return (
    <Link
      href="/cadastro"
      onClick={() => medir("clique_cadastro", { lugar })}
      className={`${pequeno ? "min-h-11 px-4 text-base" : "min-h-14 px-4 text-[1.05rem] sm:px-7 sm:text-lg"} inline-flex items-center justify-center rounded-xl text-center font-bold shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 ${cores} ${className}`}
    >
      {texto}
    </Link>
  );
}

// Faixa fixa no rodapé do celular, com o botão de cadastro sempre à mão.
export function BarraFixaCelular() {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 p-3 shadow-[0_-4px_16px_rgba(15,23,42,0.08)] backdrop-blur sm:hidden">
      <BotaoCadastro lugar="barra_fixa_celular" className="w-full" />
    </div>
  );
}
