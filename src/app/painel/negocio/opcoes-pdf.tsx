"use client";

// Opções do PDF (manual, apresentação, assinatura, cor). Usado na etapa "Finalizar" e em "Meu negócio".
import { useRef, useState, useTransition } from "react";
import { Interruptor, Segmentado } from "@/components/controles";
import { CORES_DESTAQUE, MAX_PAGINAS_APRESENTACAO, type OpcoesPdf } from "@/lib/negocio/configuracoes";
import { enviarApresentacao, removerApresentacao } from "./actions";

export type PaginaApresentacao = { caminho: string; url: string };

export function CamposOpcoesPdf({
  pdf,
  onMudar,
  paginas,
  onPaginas,
}: {
  pdf: OpcoesPdf;
  onMudar: (p: OpcoesPdf) => void;
  paginas: PaginaApresentacao[];
  onPaginas: (p: PaginaApresentacao[]) => void;
}) {
  const mudar = (parte: Partial<OpcoesPdf>) => onMudar({ ...pdf, ...parte });

  return (
    <div className="space-y-3">
      <Interruptor ligado={pdf.incluirManual} onMudar={(v) => mudar({ incluirManual: v })} dica="Como cada serviço é feito, conforme NBR 5410 e NR-10.">
        Incluir manual descritivo de serviços
      </Interruptor>

      <div>
        <Interruptor
          ligado={pdf.incluirApresentacao}
          onMudar={(v) => mudar({ incluirApresentacao: v })}
          dica={paginas.length ? `${paginas.length} ${paginas.length === 1 ? "página enviada" : "páginas enviadas"}` : "Nenhuma página enviada ainda"}
        >
          Incluir apresentação da empresa
        </Interruptor>
        {pdf.incluirApresentacao && (
          <div className="mt-2 space-y-3 rounded-lg bg-slate-50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-slate-700">Posição no PDF</span>
              <Segmentado
                rotulo="Posição da apresentação"
                valor={pdf.posicaoApresentacao}
                opcoes={[
                  { valor: "antes", rotulo: "Antes do orçamento" },
                  { valor: "depois", rotulo: "Depois" },
                ]}
                onMudar={(v) => mudar({ posicaoApresentacao: v })}
              />
            </div>
            <GerenciarApresentacao paginas={paginas} onPaginas={onPaginas} />
          </div>
        )}
      </div>

      <Interruptor ligado={pdf.incluirAssinatura} onMudar={(v) => mudar({ incluirAssinatura: v })} dica="Linhas para você e o cliente assinarem.">
        Incluir assinatura
      </Interruptor>

      <SeletorCor cor={pdf.corDestaque} onMudar={(c) => mudar({ corDestaque: c })} />
    </div>
  );
}

export function SeletorCor({ cor, onMudar }: { cor: string; onMudar: (c: string) => void }) {
  const personalizada = !CORES_DESTAQUE.includes(cor.toLowerCase());
  return (
    <fieldset>
      <legend className="mb-2 font-medium text-slate-900">Cor de destaque</legend>
      <div className="flex flex-wrap gap-2">
        {CORES_DESTAQUE.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`Cor ${c}`}
            aria-pressed={cor.toLowerCase() === c}
            onClick={() => onMudar(c)}
            className={`h-11 w-11 rounded-full ring-offset-2 transition ${cor.toLowerCase() === c ? "ring-2 ring-slate-900" : ""}`}
            style={{ backgroundColor: c }}
          />
        ))}
        <label
          className={`relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-2 border-dashed border-slate-300 text-lg ring-offset-2 ${personalizada ? "ring-2 ring-slate-900" : ""}`}
          style={personalizada ? { backgroundColor: cor } : undefined}
          title="Outra cor"
        >
          <span aria-hidden className={personalizada ? "sr-only" : ""}>
            +
          </span>
          <input type="color" value={cor} onChange={(e) => onMudar(e.target.value)} aria-label="Escolher outra cor" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
        </label>
      </div>
    </fieldset>
  );
}

function GerenciarApresentacao({ paginas, onPaginas }: { paginas: PaginaApresentacao[]; onPaginas: (p: PaginaApresentacao[]) => void }) {
  const [erro, setErro] = useState("");
  const [ocupado, iniciar] = useTransition();
  const arquivo = useRef<HTMLInputElement>(null);

  function enviar(f: File | undefined) {
    if (!f) return;
    const dados = new FormData();
    dados.set("arquivo", f);
    iniciar(async () => {
      const r = await enviarApresentacao(dados);
      if (r.ok) {
        setErro("");
        onPaginas(r.paginas);
      } else setErro(r.mensagem);
      if (arquivo.current) arquivo.current.value = "";
    });
  }

  function remover(caminho: string) {
    iniciar(async () => {
      const r = await removerApresentacao(caminho);
      if (r.ok) onPaginas(r.paginas);
      else setErro(r.mensagem);
    });
  }

  return (
    <div className="space-y-2">
      {paginas.length > 0 && (
        <ol className="grid grid-cols-3 gap-2">
          {paginas.map((p, i) => (
            <li key={p.caminho} className="relative overflow-hidden rounded-lg bg-white ring-1 ring-slate-200">
              {/* eslint-disable-next-line @next/next/no-img-element -- link temporário do Storage */}
              <img src={p.url} alt={`Página ${i + 1} da apresentação`} className="aspect-[3/4] w-full object-cover" />
              <button
                type="button"
                disabled={ocupado}
                onClick={() => remover(p.caminho)}
                aria-label={`Apagar página ${i + 1}`}
                className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-red-700 shadow"
              >
                ✕
              </button>
            </li>
          ))}
        </ol>
      )}
      {paginas.length < MAX_PAGINAS_APRESENTACAO && (
        <label className={`flex min-h-12 cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-blue-300 bg-white px-3 text-center font-semibold text-blue-700 ${ocupado ? "opacity-60" : ""}`}>
          {ocupado ? "Enviando..." : `+ Enviar página (imagem PNG ou JPG)`}
          <input ref={arquivo} type="file" accept="image/png,image/jpeg" disabled={ocupado} onChange={(e) => enviar(e.target.files?.[0])} className="sr-only" />
        </label>
      )}
      <p className="text-xs text-slate-600">Até {MAX_PAGINAS_APRESENTACAO} páginas, 5 MB cada. Fica salvo na sua conta.</p>
      {erro && (
        <p role="alert" className="text-sm text-red-700">
          {erro}
        </p>
      )}
    </div>
  );
}
