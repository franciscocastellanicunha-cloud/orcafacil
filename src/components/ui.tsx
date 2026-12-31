"use client";

import Image from "next/image";
import { useFormStatus } from "react-dom";
import type { InputHTMLAttributes, ReactNode } from "react";
import marcaBranca from "@/assets/marca/orcasempre-branca.png";
import marcaVerde from "@/assets/marca/orcasempre-verde.png";

// Logo do OrçaSempre (o raio faz o papel da cedilha). "branca" é para fundo escuro.
// A altura vem do className (padrão h-9, h-10 em tela maior); a largura acompanha.
export function Logo({ variante = "verde", className = "h-9 w-auto sm:h-10" }: { variante?: "verde" | "branca"; className?: string }) {
  return <Image src={variante === "branca" ? marcaBranca : marcaVerde} alt="OrçaSempre" className={className} priority />;
}

type CampoProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  name: string;
  dica?: string;
};

export function Campo({ label, name, dica, ...props }: CampoProps) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      <input
        name={name}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
        {...props}
      />
      {dica && <span className="mt-1 block text-xs text-slate-600">{dica}</span>}
    </label>
  );
}

export function BotaoEnviar({ children, carregando }: { children: ReactNode; carregando: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-lg bg-blue-700 px-4 py-3 text-base font-semibold text-white transition hover:bg-blue-800 disabled:cursor-wait disabled:opacity-70"
    >
      {pending ? carregando : children}
    </button>
  );
}

export function Aviso({ tipo, children }: { tipo: "erro" | "sucesso"; children: ReactNode }) {
  const cores =
    tipo === "erro"
      ? "border-red-200 bg-red-50 text-red-800"
      : "border-green-200 bg-green-50 text-green-800";
  return (
    <p role={tipo === "erro" ? "alert" : "status"} className={`rounded-lg border px-3 py-2.5 text-sm ${cores}`}>
      {children}
    </p>
  );
}

function IconeGoogle() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export function BotaoGoogle({ acao }: { acao: () => Promise<void> }) {
  return (
    <form action={acao}>
      <GoogleSubmit />
    </form>
  );
}

function GoogleSubmit() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-3 text-base font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-70"
    >
      <IconeGoogle />
      {pending ? "Abrindo o Google..." : "Continuar com Google"}
    </button>
  );
}

export function Divisor() {
  return (
    <div className="flex items-center gap-3 text-xs uppercase text-slate-500">
      <span className="h-px flex-1 bg-slate-200" />
      ou
      <span className="h-px flex-1 bg-slate-200" />
    </div>
  );
}

// Caixa de aceite: começa SEMPRE desmarcada e o link abre o documento em outra aba.
export function CaixaAceite({ name, children }: { name: string; children: ReactNode }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg py-1 text-sm text-slate-800">
      <input type="checkbox" name={name} required className="mt-0.5 h-5 w-5 shrink-0 rounded border-slate-400 accent-blue-700" />
      <span>{children}</span>
    </label>
  );
}

// Link para um documento legal dentro de um texto (abre em outra aba, para não perder o formulário).
export function LinkDocumento({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="font-semibold text-blue-700 underline">
      {children}
    </a>
  );
}
