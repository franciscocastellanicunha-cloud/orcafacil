"use client";

// Formulário dos dados de pagamento (Pix e conta). Usado em "Meu negócio" e na etapa "Finalizar".
// Ao salvar, os dados ficam guardados na conta e vêm preenchidos nos próximos orçamentos.
import { useState, useTransition } from "react";
import { inputBase } from "@/components/controles";
import { mascararDocumento, mascararTelefone } from "@/lib/formatos";
import {
  TIPOS_CHAVE_PIX,
  formatarChavePix,
  type DadosPagamento,
  type ErrosPagamento,
  type TipoChavePix,
} from "@/lib/negocio/configuracoes";
import { salvarDadosPagamento } from "./actions";

function mascararChave(tipo: TipoChavePix | null, v: string) {
  if (tipo === "celular") return mascararTelefone(v);
  if (tipo === "cpf" || tipo === "cnpj") return mascararDocumento(tipo, v);
  return v;
}

const placeholderChave: Record<TipoChavePix, string> = {
  celular: "(61) 99999-1234",
  cpf: "000.000.000-00",
  cnpj: "00.000.000/0000-00",
  email: "voce@email.com",
  aleatoria: "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
};

function Campo({ rotulo, erro, children }: { rotulo: string; erro?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">{rotulo}</span>
      {children}
      {erro && <span className="mt-1 block text-xs text-red-700">{erro}</span>}
    </label>
  );
}

export function FormPagamento({
  inicial,
  onSalvo,
  onCancelar,
}: {
  inicial: DadosPagamento;
  onSalvo: (d: DadosPagamento) => void;
  onCancelar?: () => void;
}) {
  const [d, setD] = useState<DadosPagamento>({ ...inicial, pixChave: formatarChavePix(inicial.pixTipo, inicial.pixChave) });
  const [maisDados, setMaisDados] = useState(!!(inicial.banco || inicial.agencia || inicial.conta));
  const [erros, setErros] = useState<ErrosPagamento>({});
  const [mensagem, setMensagem] = useState("");
  const [salvando, iniciar] = useTransition();

  const mudar = (parte: Partial<DadosPagamento>) => setD((atual) => ({ ...atual, ...parte }));
  const classe = (erro?: string) => `${inputBase} ${erro ? "border-red-400" : "border-slate-300"}`;

  function salvar() {
    iniciar(async () => {
      const r = await salvarDadosPagamento(d);
      if (r.ok) {
        setErros({});
        setMensagem("");
        onSalvo(r.dados);
      } else {
        setErros(r.erros ?? {});
        setMensagem(r.mensagem);
        if (r.erros?.banco || r.erros?.agencia || r.erros?.conta) setMaisDados(true);
      }
    });
  }

  return (
    <div className="space-y-3">
      <Campo rotulo="Favorecido (quem recebe)" erro={erros.favorecido}>
        <input value={d.favorecido} onChange={(e) => mudar({ favorecido: e.target.value })} placeholder="Nome completo ou da empresa" autoComplete="name" className={classe(erros.favorecido)} />
      </Campo>

      <Campo rotulo="Tipo de chave Pix" erro={erros.pixTipo}>
        <select
          value={d.pixTipo ?? ""}
          onChange={(e) => {
            const tipo = (e.target.value || null) as TipoChavePix | null;
            mudar({ pixTipo: tipo, pixChave: mascararChave(tipo, d.pixChave) });
          }}
          className={classe(erros.pixTipo)}
        >
          <option value="">Sem Pix</option>
          {TIPOS_CHAVE_PIX.map((t) => (
            <option key={t.valor} value={t.valor}>
              {t.rotulo}
            </option>
          ))}
        </select>
      </Campo>

      {d.pixTipo && (
        <Campo rotulo="Chave Pix" erro={erros.pixChave}>
          <input
            value={d.pixChave}
            onChange={(e) => mudar({ pixChave: mascararChave(d.pixTipo, e.target.value) })}
            placeholder={placeholderChave[d.pixTipo]}
            inputMode={d.pixTipo === "email" || d.pixTipo === "aleatoria" ? "text" : "numeric"}
            autoCapitalize="none"
            className={classe(erros.pixChave)}
          />
        </Campo>
      )}
      {!d.pixTipo && erros.pixChave && <p className="text-xs text-red-700">{erros.pixChave}</p>}

      <Campo rotulo="Observação de pagamento (opcional)">
        <textarea
          value={d.observacao}
          onChange={(e) => mudar({ observacao: e.target.value })}
          rows={2}
          maxLength={500}
          placeholder="Ex.: envie o comprovante pelo WhatsApp."
          className={classe()}
        />
      </Campo>

      <div className="rounded-lg border border-slate-200">
        <button
          type="button"
          aria-expanded={maisDados}
          onClick={() => setMaisDados(!maisDados)}
          className="flex min-h-12 w-full items-center justify-between px-3 text-left font-medium text-slate-700"
        >
          Mais dados bancários
          <span aria-hidden>{maisDados ? "▲" : "▼"}</span>
        </button>
        {maisDados && (
          <div className="space-y-3 border-t border-slate-200 p-3">
            <Campo rotulo="Banco" erro={erros.banco}>
              <input value={d.banco} onChange={(e) => mudar({ banco: e.target.value })} placeholder="Ex.: Banco do Brasil" className={classe(erros.banco)} />
            </Campo>
            <div className="grid grid-cols-2 gap-3">
              <Campo rotulo="Agência" erro={erros.agencia}>
                <input value={d.agencia} onChange={(e) => mudar({ agencia: e.target.value })} inputMode="numeric" className={classe(erros.agencia)} />
              </Campo>
              <Campo rotulo="Conta" erro={erros.conta}>
                <input value={d.conta} onChange={(e) => mudar({ conta: e.target.value })} inputMode="numeric" placeholder="00000-0" className={classe(erros.conta)} />
              </Campo>
            </div>
            <Campo rotulo="Tipo de conta">
              <select
                value={d.contaTipo ?? ""}
                onChange={(e) => mudar({ contaTipo: (e.target.value || null) as DadosPagamento["contaTipo"] })}
                className={classe()}
              >
                <option value="">—</option>
                <option value="corrente">Corrente</option>
                <option value="poupanca">Poupança</option>
              </select>
            </Campo>
          </div>
        )}
      </div>

      {mensagem && (
        <p role="alert" className="text-sm text-red-700">
          {mensagem}
        </p>
      )}
      <div className="flex gap-2">
        {onCancelar && (
          <button type="button" onClick={onCancelar} className="min-h-12 rounded-lg border border-slate-300 px-4 font-medium text-slate-700 hover:bg-slate-50">
            Cancelar
          </button>
        )}
        <button
          type="button"
          onClick={salvar}
          disabled={salvando}
          className="min-h-12 flex-1 rounded-lg bg-blue-700 px-4 font-semibold text-white hover:bg-blue-800 disabled:cursor-wait disabled:opacity-60"
        >
          {salvando ? "Salvando..." : "Salvar dados de pagamento"}
        </button>
      </div>
    </div>
  );
}
