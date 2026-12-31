// Regras das notas fiscais das despesas (sem banco, sem tela, para poder testar).
import { chaveMaterial } from "../materiais/materiais.ts";
import { QUANTIDADE_MAX_MIL, VALOR_MAX_CENTAVOS, subtotalCentavos } from "../orcamento/calculos.ts";

export const BUCKET_NOTAS = "notas";
export const TAMANHO_MAX_NOTA = 5 * 1024 * 1024; // 5 MB (o mesmo limite da pasta no Supabase)
export const MAX_ITENS_NOTA = 100;

// Tipos de arquivo aceitos -> extensão do arquivo guardado.
export const TIPOS_NOTA: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

// Unidades de compra de material.
export const UNIDADES_NOTA = [
  { valor: "unidade", rotulo: "unidade" },
  { valor: "metro", rotulo: "metro" },
  { valor: "rolo", rotulo: "rolo" },
  { valor: "cartela", rotulo: "cartela" },
] as const;
export type UnidadeNota = (typeof UNIDADES_NOTA)[number]["valor"];
export const ehUnidadeNota = (v: unknown): v is UnidadeNota => UNIDADES_NOTA.some((u) => u.valor === v);

export type ItemNota = {
  nome: string;
  unidade: UnidadeNota;
  quantidadeMil: number; // milésimos (1,5 m = 1500)
  valorUnitarioCentavos: number;
};

// Dados extras de uma despesa (vêm do 013_notas_fiscais.sql).
export type ExtrasDespesa = { loja: string; notaArquivo: string | null; itens: ItemNota[] };

const inteiroEntre = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;

// Confere os itens que vieram do navegador. Devolve a mensagem do primeiro problema, ou null.
export function conferirItensNota(itens: unknown): string | null {
  if (!Array.isArray(itens)) return "Itens inválidos.";
  if (itens.length > MAX_ITENS_NOTA) return `A nota pode ter no máximo ${MAX_ITENS_NOTA} itens.`;
  for (const [n, i] of itens.entries()) {
    const pos = `Item ${n + 1}`;
    if (typeof i !== "object" || i === null) return `${pos}: inválido.`;
    const it = i as Record<string, unknown>;
    if (typeof it.nome !== "string" || !it.nome.trim() || it.nome.length > 200) return `${pos}: informe o nome do material.`;
    if (!ehUnidadeNota(it.unidade)) return `${pos}: unidade inválida.`;
    if (!inteiroEntre(it.quantidadeMil, 1, QUANTIDADE_MAX_MIL)) return `${pos}: quantidade inválida.`;
    if (!inteiroEntre(it.valorUnitarioCentavos, 0, VALOR_MAX_CENTAVOS)) return `${pos}: preço inválido.`;
  }
  return null;
}

// Soma dos itens (quantidade × preço de cada um).
export function somaItensNota(itens: ItemNota[]) {
  return itens.reduce((s, i) => s + subtotalCentavos(i.quantidadeMil, i.valorUnitarioCentavos), 0);
}

// Linhas para gravar no banco (função salvar_itens_despesa).
export function itensParaBanco(itens: ItemNota[]) {
  return itens.map((i) => ({
    material: chaveMaterial(i.nome),
    nome: i.nome.trim(),
    unidade: i.unidade,
    quantidade_mil: i.quantidadeMil,
    valor_unitario_centavos: i.valorUnitarioCentavos,
  }));
}

// Preços que vão para "Meus preços de material": o preço unitário pago em cada material.
// Material repetido na mesma nota: vale o último. Item de preço zero (brinde) não entra.
export function precosDaNota(itens: ItemNota[]) {
  const porChave = new Map<string, { chave: string; nome: string; unidade: UnidadeNota; precoCentavos: number }>();
  for (const i of itens) {
    if (i.valorUnitarioCentavos <= 0) continue;
    const chave = chaveMaterial(i.nome);
    if (chave) porChave.set(chave, { chave, nome: i.nome.trim(), unidade: i.unidade, precoCentavos: i.valorUnitarioCentavos });
  }
  return [...porChave.values()];
}

// O arquivo da nota sempre fica na pasta do próprio usuário: "<id do usuário>/<arquivo>".
export function caminhoNotaDoUsuario(caminho: unknown, usuarioId: string): caminho is string {
  return (
    typeof caminho === "string" &&
    caminho.startsWith(`${usuarioId}/`) &&
    /^[0-9a-f-]{36}\/[\w.-]{1,120}$/i.test(caminho) &&
    !caminho.includes("..")
  );
}

export const ehPdf = (caminho: string) => caminho.toLowerCase().endsWith(".pdf");
