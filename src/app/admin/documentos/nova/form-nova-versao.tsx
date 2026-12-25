"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Interruptor, inputBase } from "@/components/controles";
import { DOCUMENTOS, type TipoDocumentoLegal } from "@/lib/legal/documento";
import { publicarDocumento } from "../../actions";

const CAMPOS = [
  "nome_fantasia",
  "fornecedor_nome",
  "fornecedor_documento",
  "fornecedor_endereco",
  "fornecedor_email",
  "fornecedor_telefone",
  "fornecedor_responsavel",
  "encarregado",
  "preco",
  "limite_gratis",
  "tolerancia_dias",
];

export function FormNovaVersao({
  tipo,
  versaoAtual,
  tituloInicial,
  conteudoInicial,
}: {
  tipo: TipoDocumentoLegal;
  versaoAtual: number;
  tituloInicial: string;
  conteudoInicial: string;
}) {
  const [titulo, setTitulo] = useState(tituloInicial);
  const [conteudo, setConteudo] = useState(conteudoInicial);
  const [resumo, setResumo] = useState("");
  const [exige, setExige] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [retorno, setRetorno] = useState<{ ok: boolean; texto: string } | null>(null);
  const [ocupado, iniciar] = useTransition();
  const alterado = conteudo.trim() !== conteudoInicial.trim() || titulo.trim() !== tituloInicial.trim();

  if (retorno?.ok) {
    return (
      <div className="space-y-3 rounded-2xl bg-green-50 p-5 ring-1 ring-green-200">
        <p className="font-semibold text-green-900">{retorno.texto}</p>
        <div className="flex flex-wrap gap-2">
          <Link href={DOCUMENTOS[tipo].caminho} target="_blank" className="inline-flex min-h-11 items-center rounded-lg bg-blue-700 px-4 font-semibold text-white">
            Ver publicado
          </Link>
          <Link href="/admin/documentos" className="inline-flex min-h-11 items-center rounded-lg px-4 font-semibold text-blue-700 ring-1 ring-blue-200">
            Voltar
          </Link>
        </div>
      </div>
    );
  }

  return (
    <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
      <p className="text-sm text-slate-600">
        Será publicada como <strong>versão {versaoAtual + 1}</strong>. Formato: <code>## </code> seção, <code>### </code> subtítulo, <code>- </code> item de lista,
        linha em branco entre parágrafos, <code>**negrito**</code>. Campos preenchidos sozinhos:{" "}
        {CAMPOS.map((c) => (
          <code key={c} className="mr-1 rounded bg-slate-100 px-1 text-xs">{`{{${c}}}`}</code>
        ))}
      </p>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">Título</span>
        <input value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={120} className={`${inputBase} border-slate-300`} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">Texto</span>
        <textarea
          value={conteudo}
          onChange={(e) => setConteudo(e.target.value)}
          rows={22}
          spellCheck
          className={`${inputBase} border-slate-300 font-mono text-sm leading-relaxed`}
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">O que mudou (aparece para os usuários)</span>
        <input value={resumo} onChange={(e) => setResumo(e.target.value)} maxLength={1000} placeholder="Ex.: novo e-mail de atendimento" className={`${inputBase} border-slate-300`} />
      </label>
      {tipo !== "cancelamento" && (
        <Interruptor
          ligado={exige}
          onMudar={setExige}
          dica="Ligue só para mudanças relevantes: todos os usuários terão de aceitar de novo antes de continuar."
        >
          Mudança relevante: pedir novo aceite
        </Interruptor>
      )}

      {retorno && !retorno.ok && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {retorno.texto}
        </p>
      )}

      {confirmando ? (
        <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3">
          <p className="text-sm text-amber-950">
            Publicar a versão {versaoAtual + 1}? Depois de publicada, ela não pode ser editada nem apagada.
            {exige && " Todos os usuários terão de aceitar de novo."}
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              disabled={ocupado}
              onClick={() =>
                iniciar(async () => {
                  const r = await publicarDocumento({ tipo, titulo, conteudo, resumo, exigeNovoAceite: exige });
                  setRetorno({ ok: r.ok, texto: r.mensagem });
                  setConfirmando(false);
                })
              }
              className="min-h-12 rounded-lg bg-blue-700 font-semibold text-white disabled:opacity-60"
            >
              {ocupado ? "Publicando..." : "Sim, publicar"}
            </button>
            <button type="button" onClick={() => setConfirmando(false)} className="min-h-12 rounded-lg bg-white font-semibold text-slate-700 ring-1 ring-slate-300">
              Voltar a editar
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={!alterado && versaoAtual > 0}
          onClick={() => setConfirmando(true)}
          className="min-h-12 w-full rounded-lg bg-blue-700 font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
        >
          {alterado || versaoAtual === 0 ? "Publicar nova versão" : "Altere o texto para publicar"}
        </button>
      )}
    </section>
  );
}
