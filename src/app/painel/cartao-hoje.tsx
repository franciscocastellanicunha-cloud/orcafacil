import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { listarCompromissos } from "@/lib/agenda/dados";
import { hojeEmBrasilia } from "@/lib/agenda/datas";
import { CartaoCompromisso } from "./agenda/cartao-compromisso";

// Cartão "Hoje" do Início: os compromissos do dia.
export async function CartaoHoje({ supabase, usuarioId }: { supabase: SupabaseClient; usuarioId: string }) {
  const hoje = hojeEmBrasilia();
  const lista = await listarCompromissos(supabase, usuarioId, { de: hoje, ate: hoje });
  if (!lista) return null; // tabela ainda não criada (SQL 005): o Início segue normal

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-semibold text-slate-900">📅 Hoje</h2>
        <Link href="/painel/agenda" className="text-sm font-medium text-blue-700 hover:underline">
          Ver agenda →
        </Link>
      </div>
      {lista.length ? (
        <ul className="space-y-2">
          {lista.map((c) => (
            <li key={c.id}>
              <CartaoCompromisso c={c} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-500">
          Nenhum compromisso hoje.{" "}
          <Link href="/painel/agenda/novo" className="font-medium text-blue-700 hover:underline">
            Agendar
          </Link>
        </p>
      )}
    </section>
  );
}
