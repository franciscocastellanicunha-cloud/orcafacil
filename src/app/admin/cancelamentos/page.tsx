import { Suspense } from "react";
import { dataBR } from "@/lib/agenda/datas";
import { dataHoraBR } from "@/lib/legal/datas";
import { exigirAdmin, nomesDosUsuarios } from "../guarda";
import { Tabela } from "../tabela";

const RESULTADO: Record<string, string> = { cancelada: "Cancelada", falhou: "Falhou", ja_cancelada: "Nada a cancelar" };

export default function CancelamentosPage() {
  return (
    <>
      <h1 className="text-2xl font-bold text-slate-900">Registros de cancelamento</h1>
      <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
        <Conteudo />
      </Suspense>
    </>
  );
}

async function Conteudo() {
  const { supabase } = await exigirAdmin();
  const { data, error } = await supabase
    .from("cancelamentos")
    .select("id, usuario_id, solicitado_em, resultado, detalhe, acesso_ate")
    .order("solicitado_em", { ascending: false })
    .limit(300);
  if (error) return <p className="text-red-700">Não foi possível carregar.</p>;
  const nomes = await nomesDosUsuarios(supabase, (data ?? []).map((c) => c.usuario_id));
  return (
    <Tabela
      colunas={["Usuário", "Quando", "Resultado", "Acesso até", "Detalhe"]}
      vazio="Nenhum pedido de cancelamento."
      linhas={(data ?? []).map((c) => ({
        id: c.id,
        celulas: [
          nomes.get(c.usuario_id) ?? String(c.usuario_id).slice(0, 8),
          dataHoraBR(c.solicitado_em),
          RESULTADO[c.resultado] ?? c.resultado,
          c.acesso_ate ? dataBR(c.acesso_ate) : "—",
          c.detalhe || "—",
        ],
      }))}
    />
  );
}
