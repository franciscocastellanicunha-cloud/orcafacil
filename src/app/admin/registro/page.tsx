import { Suspense } from "react";
import { dataHoraBR } from "@/lib/legal/datas";
import { exigirAdmin, nomesDosUsuarios } from "../guarda";
import { Tabela } from "../tabela";

const ACAO: Record<string, string> = {
  fornecedor_atualizado: "Dados do fornecedor alterados",
  documento_publicado: "Documento publicado",
  solicitacao_concluida: "Pedido concluído",
  solicitacao_recusada: "Pedido recusado",
};

export default function RegistroPage() {
  return (
    <>
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Registro de eventos</h1>
        <p className="text-sm text-slate-600">Gravado pelo banco a cada mudança na área administrativa.</p>
      </div>
      <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
        <Conteudo />
      </Suspense>
    </>
  );
}

async function Conteudo() {
  const { supabase } = await exigirAdmin();
  const { data, error } = await supabase.from("registro_admin").select("id, usuario_id, acao, detalhe, criado_em").order("criado_em", { ascending: false }).limit(300);
  if (error) return <p className="text-red-700">Não foi possível carregar.</p>;
  const nomes = await nomesDosUsuarios(supabase, (data ?? []).map((r) => r.usuario_id));
  return (
    <Tabela
      colunas={["Quando", "Quem", "O quê", "Detalhe"]}
      vazio="Nenhum evento ainda."
      linhas={(data ?? []).map((r) => ({
        id: String(r.id),
        celulas: [
          dataHoraBR(r.criado_em),
          r.usuario_id ? nomes.get(r.usuario_id) ?? String(r.usuario_id).slice(0, 8) : "Sistema / SQL",
          ACAO[r.acao] ?? r.acao,
          r.detalhe || "—",
        ],
      }))}
    />
  );
}
