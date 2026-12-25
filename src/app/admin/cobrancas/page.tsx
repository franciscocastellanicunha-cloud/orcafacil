import { Suspense } from "react";
import { dataBR } from "@/lib/agenda/datas";
import { ROTULO_SITUACAO, ehSituacaoCobranca, rotuloFormaAsaas } from "@/lib/assinatura/historico";
import { dataHoraBR } from "@/lib/legal/datas";
import { formatarDinheiro } from "@/lib/orcamento/calculos";
import { exigirAdmin, nomesDosUsuarios } from "../guarda";
import { Tabela } from "../tabela";

export default function CobrancasPage() {
  return (
    <>
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Histórico de cobranças</h1>
        <p className="text-sm text-slate-600">
          Somente leitura: a situação de cada cobrança vem dos avisos do Asaas. Reembolso se faz no painel do Asaas (o aviso de estorno atualiza aqui).
        </p>
      </div>
      <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
        <Conteudo />
      </Suspense>
    </>
  );
}

async function Conteudo() {
  const { supabase } = await exigirAdmin();
  const { data, error } = await supabase
    .from("assinatura_cobrancas")
    .select("asaas_id, usuario_id, vencimento, valor_centavos, situacao, forma, confirmado_em, estornado_em")
    .order("vencimento", { ascending: false })
    .limit(300);
  if (error) return <p className="text-red-700">Não foi possível carregar.</p>;
  const nomes = await nomesDosUsuarios(supabase, (data ?? []).map((c) => c.usuario_id));
  return (
    <Tabela
      colunas={["Usuário", "Vencimento", "Valor", "Situação", "Forma", "Confirmado", "Estorno", "Asaas"]}
      vazio="Nenhuma cobrança ainda."
      linhas={(data ?? []).map((c) => {
        const s = ehSituacaoCobranca(c.situacao) ? ROTULO_SITUACAO[c.situacao] : null;
        return {
          id: c.asaas_id,
          celulas: [
            nomes.get(c.usuario_id) ?? String(c.usuario_id).slice(0, 8),
            dataBR(c.vencimento),
            formatarDinheiro(Number(c.valor_centavos)),
            s ? <span key="s" className={`rounded-full px-2 py-0.5 text-xs font-semibold ${s.cor}`}>{s.texto}</span> : c.situacao,
            rotuloFormaAsaas(c.forma),
            c.confirmado_em ? dataBR(c.confirmado_em) : "—",
            c.estornado_em ? dataHoraBR(c.estornado_em) : "—",
            <span key="id" className="break-all font-mono text-xs">{c.asaas_id}</span>,
          ],
        };
      })}
    />
  );
}
