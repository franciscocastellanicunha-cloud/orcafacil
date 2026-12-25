"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Segmentado, inputBase } from "@/components/controles";
import { mascararDocumento } from "@/lib/formatos";
import type { Fornecedor } from "@/lib/legal/documento";
import { salvarFornecedor } from "../actions";

function Campo({ rotulo, dica, children }: { rotulo: string; dica?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">{rotulo}</span>
      {children}
      {dica && <span className="mt-1 block text-xs text-slate-600">{dica}</span>}
    </label>
  );
}

export function FormFornecedor({ inicial }: { inicial: Fornecedor }) {
  const [f, setF] = useState<Fornecedor>({
    ...inicial,
    documento: inicial.documento ? mascararDocumento(inicial.tipoPessoa === "fisica" ? "cpf" : "cnpj", inicial.documento) : "",
  });
  const [retorno, setRetorno] = useState<{ ok: boolean; texto: string } | null>(null);
  const [ocupado, iniciar] = useTransition();
  const mudar = <K extends keyof Fornecedor>(k: K, v: Fornecedor[K]) => setF((x) => ({ ...x, [k]: v }));
  const fisica = f.tipoPessoa === "fisica";

  return (
    <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
      <div>
        <span className="mb-1 block text-sm font-medium text-slate-700">Situação</span>
        <Segmentado
          rotulo="Situação jurídica"
          valor={f.tipoPessoa}
          opcoes={[
            { valor: "fisica", rotulo: "Pessoa física (sem CNPJ)" },
            { valor: "juridica", rotulo: "Empresa (CNPJ)" },
          ]}
          onMudar={(v) => setF((x) => ({ ...x, tipoPessoa: v, documento: "" }))}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo={fisica ? "Nome completo do responsável" : "Razão social"}>
          <input value={f.nomeEmpresarial} onChange={(e) => mudar("nomeEmpresarial", e.target.value)} maxLength={200} className={`${inputBase} border-slate-300`} />
        </Campo>
        <Campo rotulo="Nome fantasia">
          <input value={f.nomeFantasia} onChange={(e) => mudar("nomeFantasia", e.target.value)} maxLength={100} className={`${inputBase} border-slate-300`} />
        </Campo>
        <Campo rotulo={fisica ? "CPF" : "CNPJ"} dica={fisica ? "Atenção: aparece publicamente em Sobre e nos documentos." : undefined}>
          <input
            value={f.documento}
            onChange={(e) => mudar("documento", mascararDocumento(fisica ? "cpf" : "cnpj", e.target.value))}
            inputMode={fisica ? "numeric" : "text"}
            className={`${inputBase} border-slate-300`}
          />
        </Campo>
        <Campo rotulo="E-mail de atendimento">
          <input type="email" value={f.email} onChange={(e) => mudar("email", e.target.value)} maxLength={200} className={`${inputBase} border-slate-300`} />
        </Campo>
        <Campo rotulo="Telefone / WhatsApp de suporte">
          <input type="tel" value={f.telefone} onChange={(e) => mudar("telefone", e.target.value)} maxLength={30} className={`${inputBase} border-slate-300`} />
        </Campo>
        <Campo rotulo="Responsável pelo serviço">
          <input value={f.responsavel} onChange={(e) => mudar("responsavel", e.target.value)} maxLength={200} className={`${inputBase} border-slate-300`} />
        </Campo>
        <Campo rotulo="Encarregado de dados (LGPD)" dica="Vazio = o responsável pelo serviço.">
          <input value={f.encarregado} onChange={(e) => mudar("encarregado", e.target.value)} maxLength={200} className={`${inputBase} border-slate-300`} />
        </Campo>
      </div>
      <Campo rotulo="Endereço comercial" dica="Exigido para venda pela internet (Decreto 7.962/2013).">
        <input value={f.endereco} onChange={(e) => mudar("endereco", e.target.value)} maxLength={300} className={`${inputBase} border-slate-300`} />
      </Campo>

      {retorno && (
        <p role={retorno.ok ? "status" : "alert"} className={`text-sm font-medium ${retorno.ok ? "text-green-800" : "text-red-700"}`}>
          {retorno.texto}
        </p>
      )}
      <button
        type="button"
        disabled={ocupado}
        onClick={() => iniciar(async () => {
          const r = await salvarFornecedor(f);
          setRetorno({ ok: r.ok, texto: r.mensagem });
        })}
        className="min-h-12 w-full rounded-lg bg-blue-700 px-4 font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
      >
        {ocupado ? "Salvando..." : "Salvar"}
      </button>
    </section>
  );
}
