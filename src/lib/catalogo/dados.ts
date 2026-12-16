// Leitura do catálogo de serviços no banco (Supabase).
// Cada usuário vê os serviços de referência + os próprios, com os preços dele já aplicados.
import type { SupabaseClient } from "@supabase/supabase-js";
import { CATEGORIAS, ehFaixa, resolverPrecos, type Faixa, type PrecosFaixas } from "./faixas.ts";

export type ServicoCatalogo = {
  id: string;
  chave: string | null; // identificador fixo dos serviços de referência (liga aos materiais sugeridos)
  categoria: string;
  nome: string;
  unidade: string;
  proprio: boolean; // serviço criado pelo eletricista
  referencia: PrecosFaixas; // preço de referência (ou os preços do serviço próprio)
  precos: PrecosFaixas; // o que aparece nos botões: "Seu preço" quando existe
  seuPreco: Record<Faixa, boolean>;
  temPersonalizado: boolean;
  quando: Record<Faixa, string>; // dica "quando usar" (só para o eletricista)
};

type LinhaServico = {
  id: string;
  usuario_id: string | null;
  chave: string | null;
  categoria: string;
  nome: string;
  unidade: string;
  preco_simples_centavos: number | string;
  preco_medio_centavos: number | string;
  preco_complexo_centavos: number | string;
  quando_simples: string;
  quando_medio: string;
  quando_complexo: string;
};

const ordemCategoria = (c: string) => {
  const i = (CATEGORIAS as readonly string[]).indexOf(c);
  return i === -1 ? CATEGORIAS.length : i;
};

export async function listarCatalogo(supabase: SupabaseClient, usuarioId: string): Promise<ServicoCatalogo[] | null> {
  const [servicos, precos] = await Promise.all([
    supabase
      .from("servicos")
      .select(
        "id, usuario_id, chave, categoria, nome, unidade, preco_simples_centavos, preco_medio_centavos, preco_complexo_centavos, quando_simples, quando_medio, quando_complexo",
      )
      .or(`usuario_id.is.null,usuario_id.eq.${usuarioId}`),
    supabase.from("servico_precos").select("servico_id, faixa, valor_centavos").eq("usuario_id", usuarioId),
  ]);

  if (servicos.error || precos.error) {
    console.error("Erro ao carregar catálogo:", servicos.error ?? precos.error);
    return null;
  }

  const personalizados = new Map<string, Partial<PrecosFaixas>>();
  for (const p of precos.data as { servico_id: string; faixa: string; valor_centavos: number | string }[]) {
    if (!ehFaixa(p.faixa)) continue;
    const atual = personalizados.get(p.servico_id) ?? {};
    atual[p.faixa] = Number(p.valor_centavos);
    personalizados.set(p.servico_id, atual);
  }

  return (servicos.data as LinhaServico[])
    .map((s): ServicoCatalogo => {
      const referencia = {
        simples: Number(s.preco_simples_centavos),
        medio: Number(s.preco_medio_centavos),
        complexo: Number(s.preco_complexo_centavos),
      };
      const proprio = s.usuario_id !== null;
      // Serviço próprio é editado direto na linha dele; não tem "preço personalizado" à parte.
      const r = resolverPrecos(referencia, proprio ? {} : personalizados.get(s.id) ?? {});
      return {
        id: s.id,
        chave: s.chave,
        categoria: s.categoria,
        nome: s.nome,
        unidade: s.unidade,
        proprio,
        referencia,
        precos: r.precos,
        seuPreco: proprio ? { simples: true, medio: true, complexo: true } : r.seuPreco,
        temPersonalizado: r.temPersonalizado,
        quando: { simples: s.quando_simples, medio: s.quando_medio, complexo: s.quando_complexo },
      };
    })
    .sort(
      (a, b) =>
        ordemCategoria(a.categoria) - ordemCategoria(b.categoria) ||
        a.categoria.localeCompare(b.categoria, "pt-BR") ||
        a.nome.localeCompare(b.nome, "pt-BR"),
    );
}

// Busca sem diferenciar maiúsculas nem acentos ("lampada" acha "Lâmpada").
export function normalizarBusca(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

export function agruparPorCategoria(servicos: ServicoCatalogo[], busca = "") {
  const termo = normalizarBusca(busca);
  const grupos = new Map<string, ServicoCatalogo[]>();
  for (const s of servicos) {
    if (termo && !normalizarBusca(s.nome).includes(termo)) continue;
    grupos.set(s.categoria, [...(grupos.get(s.categoria) ?? []), s]);
  }
  return [...grupos.entries()];
}
