import Link from "next/link";
import type { Compromisso } from "@/lib/agenda/dados";
import { horaFalada } from "@/lib/agenda/datas";
import { enderecoCurto } from "@/lib/agenda/regras";
import { status as infoStatus, tipo as infoTipo } from "@/lib/agenda/tipos";

// Um compromisso na lista: hora, título, cliente, endereço curto e a cor do status.
export function CartaoCompromisso({ c }: { c: Compromisso }) {
  const st = infoStatus(c.status);
  const apagado = c.status === "cancelado";
  const endereco = enderecoCurto(c.endereco);
  return (
    <Link
      href={`/painel/agenda/${c.id}`}
      className="flex min-h-16 overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200 transition hover:ring-blue-300"
    >
      <span className={`w-1.5 shrink-0 ${st.barra}`} aria-hidden />
      <span className="flex w-16 shrink-0 items-center justify-center text-base font-bold text-slate-900">
        {horaFalada(c.hora)}
      </span>
      <span className="min-w-0 flex-1 py-2.5 pr-3">
        <span className={`block truncate font-semibold ${apagado ? "text-slate-400 line-through" : "text-slate-900"}`}>
          {infoTipo(c.tipo).icone} {c.titulo}
        </span>
        {(c.clienteNome || endereco) && (
          <span className="block truncate text-sm text-slate-500">
            {[c.clienteNome, endereco].filter(Boolean).join(" · ")}
          </span>
        )}
        {c.status !== "agendado" && (
          <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${st.selo}`}>{st.rotulo}</span>
        )}
      </span>
    </Link>
  );
}
