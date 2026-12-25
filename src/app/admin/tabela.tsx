import type { ReactNode } from "react";

// Tabela simples que vira lista no celular (cada linha um cartão).
export function Tabela({ colunas, linhas, vazio }: { colunas: string[]; linhas: { id: string; celulas: ReactNode[] }[]; vazio: string }) {
  if (!linhas.length) return <p className="rounded-xl bg-white p-4 text-slate-600 ring-1 ring-slate-200">{vazio}</p>;
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
      <table className="w-full text-left text-sm">
        <thead className="hidden bg-slate-50 text-slate-600 sm:table-header-group">
          <tr>
            {colunas.map((c) => (
              <th key={c} scope="col" className="px-3 py-2 font-semibold">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {linhas.map((l) => (
            <tr key={l.id} className="block px-3 py-2 sm:table-row sm:p-0">
              {l.celulas.map((c, i) => (
                <td key={i} className="block py-0.5 sm:table-cell sm:px-3 sm:py-2">
                  <span className="mr-1 text-slate-500 sm:hidden">{colunas[i]}:</span>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
