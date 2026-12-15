// Faixas de preço do catálogo: Simples / Médio / Complexo.
// Regras puras (sem banco), usadas no catálogo, no orçamento e nos testes.
// IMPORTANTE: nada daqui pode aparecer para o cliente (só para o eletricista).

export const FAIXAS = [
  { valor: "simples", rotulo: "Simples" },
  { valor: "medio", rotulo: "Médio" },
  { valor: "complexo", rotulo: "Complexo" },
] as const;

export type Faixa = (typeof FAIXAS)[number]["valor"];
export type FaixaItem = Faixa | "personalizado"; // gravada no item do orçamento (uso interno)
export type PrecosFaixas = Record<Faixa, number>; // centavos

export const FAIXA_PADRAO: Faixa = "medio";

export const CATEGORIAS = ["Instalação", "Manutenção", "Reparo", "Serviço", "Outros"] as const;

export function ehFaixa(v: unknown): v is Faixa {
  return v === "simples" || v === "medio" || v === "complexo";
}

export function ehFaixaItem(v: unknown): v is FaixaItem {
  return ehFaixa(v) || v === "personalizado";
}

export function rotuloFaixa(f: Faixa) {
  return FAIXAS.find((x) => x.valor === f)!.rotulo;
}

// Preço exibido: o do eletricista ("Seu preço"), se existir; senão, o de referência.
export function resolverPrecos(referencia: PrecosFaixas, personalizados: Partial<PrecosFaixas>) {
  const precos = { ...referencia };
  const seuPreco: Record<Faixa, boolean> = { simples: false, medio: false, complexo: false };
  for (const { valor: f } of FAIXAS) {
    const p = personalizados[f];
    if (p !== undefined) {
      precos[f] = p;
      seuPreco[f] = true;
    }
  }
  return { precos, seuPreco, temPersonalizado: Object.values(seuPreco).some(Boolean) };
}

// Com as 3 faixas iguais (ex.: serviço próprio com um preço só), não mostra os botões.
export function mostrarBotoesFaixa(precos: PrecosFaixas) {
  return !(precos.simples === precos.medio && precos.medio === precos.complexo);
}

// Qual botão fica marcado para um valor. null = nenhum (valor fora das faixas).
// Se duas faixas tiverem o mesmo preço, prefere a que já estava marcada, depois Médio.
export function faixaDoValor(precos: PrecosFaixas, valor: number | null, preferida?: Faixa | null): Faixa | null {
  if (valor === null) return null;
  if (preferida && precos[preferida] === valor) return preferida;
  const ordem: Faixa[] = ["medio", "simples", "complexo"];
  return ordem.find((f) => precos[f] === valor) ?? null;
}

// Faixa gravada no item: a faixa que bate com o valor, ou "personalizado".
export function faixaParaGravar(precos: PrecosFaixas | null, valor: number | null, preferida?: Faixa | null): FaixaItem | null {
  if (!precos) return null;
  return faixaDoValor(precos, valor, preferida) ?? "personalizado";
}

// Pergunta "Usar R$ X como seu preço <faixa> daqui pra frente?" ao terminar de editar o valor.
// Só pergunta se: veio do catálogo, o valor é válido, não bate com nenhuma faixa
// e ainda não perguntou nesta linha.
export function devePerguntarPreco(args: {
  veioDoCatalogo: boolean;
  precos: PrecosFaixas | null;
  valor: number | null;
  jaPerguntou: boolean;
}) {
  const { veioDoCatalogo, precos, valor, jaPerguntou } = args;
  if (!veioDoCatalogo || !precos || valor === null || jaPerguntou) return false;
  return faixaDoValor(precos, valor) === null;
}

// Serviço próprio: se o eletricista informar só um preço, vale para as três faixas.
export function completarPrecos(p: Partial<Record<Faixa, number | null>>): PrecosFaixas | null {
  const informados = FAIXAS.map((f) => p[f.valor]).filter((v): v is number => v !== null && v !== undefined);
  if (informados.length === 0) return null;
  if (informados.length === 1) {
    const [v] = informados;
    return { simples: v, medio: v, complexo: v };
  }
  // Com dois ou mais, a faixa vazia copia o Médio (ou a mais próxima informada).
  const medio = p.medio ?? p.simples ?? p.complexo!;
  return { simples: p.simples ?? medio, medio, complexo: p.complexo ?? medio };
}
