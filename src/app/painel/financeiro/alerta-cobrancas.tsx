import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { hojeEmBrasilia } from "@/lib/agenda/datas";
import { carregarFinanceiro } from "@/lib/financeiro/dados";
import { pagoDe, statusCobranca } from "@/lib/financeiro/financeiro";
import { formatarDinheiro } from "@/lib/orcamento/calculos";

// Aviso no Início: cobranças atrasadas e as que vencem hoje (lembrete do dia do vencimento).
// Não aparece se não houver nada (nem se o SQL 008 ainda não rodou).
export async function AlertaCobrancas({ supabase, usuarioId }: { supabase: SupabaseClient; usuarioId: string }) {
  const dados = await carregarFinanceiro(supabase, usuarioId);
  if (!dados) return null;
  const hoje = hojeEmBrasilia();

  let atrasadas = 0;
  let atrasadoCentavos = 0;
  let hojeQtd = 0;
  let hojeCentavos = 0;
  for (const c of dados.cobrancas) {
    const pago = pagoDe(c.pagamentos);
    const status = statusCobranca(c.valorCentavos, pago, c.vencimento, hoje);
    if (status === "atrasado") {
      atrasadas++;
      atrasadoCentavos += c.valorCentavos - pago;
    } else if (status !== "pago" && c.vencimento === hoje) {
      hojeQtd++;
      hojeCentavos += c.valorCentavos - pago;
    }
  }
  if (!atrasadas && !hojeQtd) return null;

  return (
    <Link
      href="/painel/financeiro/receber"
      className={`block rounded-xl p-4 shadow-sm ring-1 ${atrasadas ? "bg-red-50 ring-red-200" : "bg-amber-50 ring-amber-200"}`}
    >
      <p className={`font-semibold ${atrasadas ? "text-red-800" : "text-amber-900"}`}>💰 Cobranças</p>
      {atrasadas > 0 && (
        <p className="text-sm text-red-800">
          {atrasadas} {atrasadas === 1 ? "atrasada" : "atrasadas"}: <strong>{formatarDinheiro(atrasadoCentavos)}</strong>
        </p>
      )}
      {hojeQtd > 0 && (
        <p className="text-sm text-amber-900">
          {hojeQtd} {hojeQtd === 1 ? "vence" : "vencem"} hoje: <strong>{formatarDinheiro(hojeCentavos)}</strong>
        </p>
      )}
      <p className="mt-1 text-sm font-semibold text-slate-700">Cobrar no WhatsApp →</p>
    </Link>
  );
}
