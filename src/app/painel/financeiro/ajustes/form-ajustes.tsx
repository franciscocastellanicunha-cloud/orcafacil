"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { CampoNumero } from "@/components/controles";
import type { AjustesFinanceiro } from "@/lib/financeiro/dados";
import { dinheiroParaCampo, lerDinheiro } from "@/lib/orcamento/calculos";
import { lerPercentual, percentualParaCampo } from "@/lib/orcamento/pagamento";
import { salvarAjustes } from "../actions";

// "" = 0% (campo vazio vale zero).
function lerPct(texto: string) {
  if (!texto.trim()) return { ok: true as const, valor: 0 };
  return lerPercentual(texto);
}

function Bloco({ titulo, dica, children }: { titulo: string; dica: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">{titulo}</h2>
        <p className="text-sm text-slate-600">{dica}</p>
      </div>
      {children}
    </section>
  );
}

const Rotulo = ({ children }: { children: ReactNode }) => <span className="mb-1 block text-sm font-medium text-slate-700">{children}</span>;

export function FormAjustes({ ajustes }: { ajustes: AjustesFinanceiro }) {
  const { bfcacheId } = useRouter();
  return <Formulario key={bfcacheId} ajustes={ajustes} />;
}

function Formulario({ ajustes }: { ajustes: AjustesFinanceiro }) {
  const pct = (v: number) => (v ? percentualParaCampo(v) : "");
  const [credito, setCredito] = useState(pct(ajustes.taxaCreditoCentesimos));
  const [debito, setDebito] = useState(pct(ajustes.taxaDebitoCentesimos));
  const [reserva, setReserva] = useState(pct(ajustes.reservaCentesimos));
  const [meta, setMeta] = useState(ajustes.metaMensalCentavos ? dinheiroParaCampo(ajustes.metaMensalCentavos) : "");
  const [limite, setLimite] = useState(dinheiroParaCampo(ajustes.limiteMeiCentavos));
  const [resultado, setResultado] = useState<{ ok: boolean; mensagem?: string } | null>(null);
  const [ocupado, iniciar] = useTransition();

  const lc = lerPct(credito);
  const ld = lerPct(debito);
  const lr = lerPct(reserva);
  const lm = lerDinheiro(meta);
  const ll = lerDinheiro(limite);
  const erro = (l: { ok: boolean; erro?: string }) => (l.ok ? undefined : l.erro);

  function salvar() {
    if (!lc.ok || !ld.ok || !lr.ok || !lm.ok || !ll.ok || !ll.valor) {
      setResultado({ ok: false, mensagem: "Confira os campos em vermelho." });
      return;
    }
    iniciar(async () => {
      setResultado(
        await salvarAjustes({
          taxaCreditoCentesimos: lc.valor,
          taxaDebitoCentesimos: ld.valor,
          reservaCentesimos: lr.valor,
          metaMensalCentavos: lm.valor || null,
          limiteMeiCentavos: ll.valor!,
        }),
      );
    });
  }

  return (
    <div className="space-y-4">
      <Bloco titulo="Taxas da maquininha" dica="Quando o cliente paga no cartão, o app desconta a taxa para mostrar o que entrou de fato.">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Rotulo>Crédito</Rotulo>
            <CampoNumero rotulo="Taxa do crédito" sufixo="%" placeholder="Ex.: 4,99" valor={credito} onMudar={setCredito} erro={erro(lc)} />
          </div>
          <div>
            <Rotulo>Débito</Rotulo>
            <CampoNumero rotulo="Taxa do débito" sufixo="%" placeholder="Ex.: 1,99" valor={debito} onMudar={setDebito} erro={erro(ld)} />
          </div>
        </div>
      </Bloco>

      <Bloco titulo="Reserva" dica="Quantos % de cada recebimento separar para imposto, ferramenta nova e meses fracos.">
        <div className="max-w-40">
          <CampoNumero rotulo="Percentual da reserva" sufixo="%" placeholder="Ex.: 10" valor={reserva} onMudar={setReserva} erro={erro(lr)} />
        </div>
      </Bloco>

      <Bloco titulo="Meta de lucro por mês" dica="Quanto você quer ganhar por mês. O resumo mostra quanto falta.">
        <CampoNumero rotulo="Meta mensal" prefixo="R$" placeholder="Ex.: 6.000,00" valor={meta} onMudar={setMeta} erro={erro(lm)} />
      </Bloco>

      <Bloco titulo="Limite do MEI" dica="Faturamento máximo por ano. Confira o valor em vigor com seu contador.">
        <CampoNumero rotulo="Limite anual do MEI" prefixo="R$" valor={limite} onMudar={setLimite} erro={erro(ll)} />
      </Bloco>

      {resultado && (
        <p role={resultado.ok ? "status" : "alert"} className={`text-sm ${resultado.ok ? "text-green-700" : "text-red-700"}`}>
          {resultado.ok ? "✓ " : ""}
          {resultado.mensagem}
        </p>
      )}
      <button type="button" onClick={salvar} disabled={ocupado} className="min-h-12 w-full rounded-lg bg-blue-700 font-semibold text-white hover:bg-blue-800 disabled:cursor-wait disabled:opacity-60">
        {ocupado ? "Salvando..." : "Salvar ajustes"}
      </button>
    </div>
  );
}
