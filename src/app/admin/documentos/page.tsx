import { Suspense } from "react";
import Link from "next/link";
import { DOCUMENTOS, type TipoDocumentoLegal } from "@/lib/legal/documento";
import { listarVersoes } from "@/lib/legal/dados";
import { dataHoraBR } from "@/lib/legal/datas";
import { exigirAdmin } from "../guarda";

export default function DocumentosAdminPage() {
  return (
    <>
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Documentos e versões</h1>
        <p className="text-sm text-slate-600">Versões publicadas não mudam nem somem. Para alterar um texto, publique uma versão nova.</p>
      </div>
      <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
        <Conteudo />
      </Suspense>
    </>
  );
}

async function Conteudo() {
  const { supabase } = await exigirAdmin();
  const tipos = Object.keys(DOCUMENTOS) as TipoDocumentoLegal[];
  const versoes = await Promise.all(tipos.map((t) => listarVersoes(supabase, t)));

  return (
    <div className="space-y-4">
      {tipos.map((t, i) => (
        <section key={t} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900">{DOCUMENTOS[t].titulo}</h2>
            <Link
              href={`/admin/documentos/nova?tipo=${t}`}
              className="inline-flex min-h-11 items-center rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800"
            >
              Publicar nova versão
            </Link>
          </div>
          {versoes[i].length === 0 ? (
            <p className="mt-2 text-sm text-slate-600">Nenhuma versão. Rode o 010_legal_seed.sql ou publique a primeira.</p>
          ) : (
            <ul className="mt-2 divide-y divide-slate-100 text-sm">
              {versoes[i].map((v, j) => (
                <li key={v.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
                  <span>
                    <Link href={`${DOCUMENTOS[t].caminho}?versao=${v.versao}`} target="_blank" className="font-semibold text-blue-700 hover:underline">
                      Versão {v.versao}
                    </Link>
                    {j === 0 && <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">atual</span>}
                    {v.exigeNovoAceite && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">pediu novo aceite</span>}
                    {v.resumoMudancas && <span className="block text-slate-600">{v.resumoMudancas}</span>}
                  </span>
                  <span className="text-slate-600">{dataHoraBR(v.publicadoEm)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
