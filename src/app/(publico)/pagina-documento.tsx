import Link from "next/link";
import { DocumentoLegal } from "@/components/documento-legal";
import { DOCUMENTOS, type TipoDocumentoLegal } from "@/lib/legal/documento";
import { buscarDocumento, buscarFornecedor, camposComPlano, dataBRDeInstante, listarVersoes } from "@/lib/legal/dados";
import { createClient } from "@/lib/supabase/server";

// Conteúdo de uma página de documento: a versão atual (ou ?versao=N) e a lista de versões anteriores.
export async function PaginaDocumento({ tipo, versaoPedida }: { tipo: TipoDocumentoLegal; versaoPedida: string | string[] | undefined }) {
  const n = typeof versaoPedida === "string" && /^\d{1,6}$/.test(versaoPedida) ? Number(versaoPedida) : undefined;
  const supabase = await createClient();
  const [doc, fornecedor, versoes] = await Promise.all([buscarDocumento(supabase, tipo, n), buscarFornecedor(supabase), listarVersoes(supabase, tipo)]);
  const info = DOCUMENTOS[tipo];

  if (!doc || !fornecedor) {
    return (
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-slate-900">{info.titulo}</h1>
        <p className="text-slate-600">{n ? "Esta versão não existe." : "Documento ainda não publicado."}</p>
        {n && (
          <Link href={info.caminho} className="font-semibold text-blue-700 hover:underline">
            Ver a versão atual
          </Link>
        )}
      </div>
    );
  }

  const atual = versoes[0]?.versao === doc.versao;
  return (
    <div className="space-y-8">
      <DocumentoLegal
        titulo={doc.titulo}
        versao={doc.versao}
        atualizadoEm={dataBRDeInstante(doc.publicadoEm)}
        conteudo={doc.conteudo}
        campos={camposComPlano(fornecedor)}
        versaoAntiga={atual ? null : { linkAtual: info.caminho }}
      />
      {versoes.length > 1 && (
        <section className="border-t border-slate-200 pt-4 print:hidden">
          <h2 className="font-semibold text-slate-900">Histórico de versões</h2>
          <ul className="mt-2 divide-y divide-slate-100 text-sm">
            {versoes.map((v) => (
              <li key={v.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
                <span>
                  {v.versao === doc.versao ? (
                    <strong>Versão {v.versao} (você está vendo)</strong>
                  ) : (
                    <Link href={`${info.caminho}?versao=${v.versao}`} className="font-medium text-blue-700 hover:underline">
                      Versão {v.versao}
                    </Link>
                  )}
                  {v.resumoMudancas && <span className="block text-slate-600">{v.resumoMudancas}</span>}
                </span>
                <span className="text-slate-600">{dataBRDeInstante(v.publicadoEm)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
