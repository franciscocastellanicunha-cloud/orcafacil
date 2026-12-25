// Mostra um documento legal (Termos, Privacidade, Cancelamento) com índice e boa leitura.
import Link from "next/link";
import { Fragment } from "react";
import { lerDocumento, type Campos, type Trecho } from "@/lib/legal/documento";

function Trechos({ trechos }: { trechos: Trecho[] }) {
  return (
    <>
      {trechos.map((t, i) =>
        t.tipo === "negrito" ? (
          <strong key={i} className="font-semibold text-slate-900">
            {t.texto}
          </strong>
        ) : t.tipo === "faltando" ? (
          <em key={i} className="rounded bg-amber-100 px-1 not-italic text-amber-900">
            {t.texto}
          </em>
        ) : (
          <Fragment key={i}>{t.texto}</Fragment>
        ),
      )}
    </>
  );
}

const textoDe = (trechos: Trecho[]) => trechos.map((t) => t.texto).join("");

export function DocumentoLegal({
  titulo,
  versao,
  atualizadoEm,
  conteudo,
  campos,
  versaoAntiga,
}: {
  titulo: string;
  versao: number;
  atualizadoEm: string; // já formatada
  conteudo: string;
  campos: Campos;
  versaoAntiga?: { linkAtual: string } | null;
}) {
  const blocos = lerDocumento(conteudo, campos);
  const secoes = blocos.filter((b) => b.tipo === "secao");

  return (
    <article className="space-y-5">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{titulo}</h1>
        <p className="text-sm text-slate-600">
          Versão {versao} · Última atualização: {atualizadoEm}
        </p>
      </header>

      {versaoAntiga && (
        <p role="note" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
          Esta é uma versão anterior, guardada para consulta.{" "}
          <Link href={versaoAntiga.linkAtual} className="font-semibold underline">
            Ver a versão atual
          </Link>
        </p>
      )}

      {secoes.length > 3 && (
        <nav aria-label="Índice" className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200 print:hidden">
          <p className="mb-2 text-sm font-semibold text-slate-700">Nesta página</p>
          <ol className="grid gap-1 text-sm sm:grid-cols-2">
            {secoes.map((s) =>
              s.tipo === "secao" ? (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="text-blue-700 hover:underline">
                    {textoDe(s.trechos)}
                  </a>
                </li>
              ) : null,
            )}
          </ol>
        </nav>
      )}

      <div className="space-y-3 leading-relaxed text-slate-800">
        {blocos.map((b, i) => {
          if (b.tipo === "secao") {
            return (
              <h2 key={i} id={b.id} className="scroll-mt-4 pt-3 text-xl font-bold text-slate-900">
                <Trechos trechos={b.trechos} />
              </h2>
            );
          }
          if (b.tipo === "subtitulo") {
            return (
              <h3 key={i} className="pt-1 text-lg font-semibold text-slate-900">
                <Trechos trechos={b.trechos} />
              </h3>
            );
          }
          if (b.tipo === "lista") {
            return (
              <ul key={i} className="list-disc space-y-1.5 pl-6 marker:text-slate-500">
                {b.itens.map((item, j) => (
                  <li key={j}>
                    <Trechos trechos={item} />
                  </li>
                ))}
              </ul>
            );
          }
          return (
            <p key={i}>
              <Trechos trechos={b.trechos} />
            </p>
          );
        })}
      </div>
    </article>
  );
}
