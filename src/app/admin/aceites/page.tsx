import { Suspense } from "react";
import { dataHoraBR } from "@/lib/legal/datas";
import { exigirAdmin, nomesDosUsuarios } from "../guarda";
import { Tabela } from "../tabela";

const ORIGEM: Record<string, string> = { cadastro: "Cadastro", primeiro_acesso: "Primeiro acesso", nova_versao: "Nova versão" };

export default function AceitesPage() {
  return (
    <>
      <h1 className="text-2xl font-bold text-slate-900">Histórico de aceites</h1>
      <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
        <Conteudo />
      </Suspense>
    </>
  );
}

async function Conteudo() {
  const { supabase } = await exigirAdmin();
  const { data, error } = await supabase
    .from("aceites")
    .select("id, usuario_id, tipo, versao, aceito_em, ip, origem")
    .order("aceito_em", { ascending: false })
    .limit(300);
  if (error) return <p className="text-red-700">Não foi possível carregar.</p>;
  const nomes = await nomesDosUsuarios(supabase, (data ?? []).map((a) => a.usuario_id));
  return (
    <>
      <p className="text-sm text-slate-600">Os 300 mais recentes. Registros não podem ser editados nem apagados.</p>
      <Tabela
        colunas={["Usuário", "Documento", "Versão", "Quando", "Origem", "IP"]}
        vazio="Nenhum aceite ainda."
        linhas={(data ?? []).map((a) => ({
          id: a.id,
          celulas: [
            a.usuario_id ? nomes.get(a.usuario_id) ?? a.usuario_id.slice(0, 8) : <em className="text-slate-500">conta excluída</em>,
            a.tipo === "termos" ? "Termos de Uso" : "Privacidade",
            a.versao,
            dataHoraBR(a.aceito_em),
            ORIGEM[a.origem] ?? a.origem,
            <span key="ip" className="font-mono text-xs">{a.ip ?? "—"}</span>,
          ],
        }))}
      />
    </>
  );
}
