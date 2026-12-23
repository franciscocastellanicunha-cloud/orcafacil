"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ehFaixaItem, type FaixaItem } from "@/lib/catalogo/faixas";
import { soDigitos } from "@/lib/formatos";
import { QUANTIDADE_MAX_MIL, VALOR_MAX_CENTAVOS, totalCliente, type ModoExibicao } from "@/lib/orcamento/calculos";
import { buscarOrcamento } from "@/lib/orcamento/dados";
import { conferirFinalizacao, paraBanco, type Finalizacao } from "@/lib/orcamento/finalizacao";
import { calcularValores, montarRecebimentos, validarCondicao } from "@/lib/orcamento/pagamento";
import { buscarConfiguracoes } from "@/lib/negocio/configuracoes";
import { salvarPadroes } from "../negocio/actions";
import { hojeEmBrasilia } from "@/lib/agenda/datas";
import { chaveMaterial, precosParaLembrar } from "@/lib/materiais/materiais";
import { PONTOS_DE_PARTIDA } from "@/lib/orcamento/pontos-de-partida";
import { semErros, validarOrcamento, type ResultadoValidacao, type StatusOrcamento } from "@/lib/orcamento/regras";
import { ehUnidade, type ValorUnidade } from "@/lib/orcamento/unidades";
import { createClient } from "@/lib/supabase/server";

async function usuarioLogado() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

// ---------- Criar: sempre pela função do banco que confere o limite grátis ----------

// A função criar_orcamento (009) trava o contador, confere o plano e cria, tudo de uma vez:
// dois cliques ao mesmo tempo não furam o limite. Se o 009 ainda não rodou (a função não existe),
// cria do jeito antigo; depois do 009 esse caminho é recusado pelo banco, então não fura nada.
async function criarNoBanco(
  supabase: Awaited<ReturnType<typeof createClient>>,
  usuarioId: string,
  modo: ModoExibicao,
  unidadePadrao: ValorUnidade,
): Promise<{ id: string } | { erro: "limite" | "falha" }> {
  const { data, error } = await supabase.rpc("criar_orcamento", { p_modo: modo, p_unidade: unidadePadrao });
  if (!error && typeof data === "string") return { id: data };

  if (error?.message.includes("limite_gratis")) return { erro: "limite" };
  if (error?.code === "PGRST202") {
    const antigo = await supabase
      .from("orcamentos")
      .insert({ usuario_id: usuarioId, modo_exibicao: modo, unidade_padrao: unidadePadrao })
      .select("id")
      .single();
    if (!antigo.error && antigo.data) return { id: antigo.data.id };
  }
  console.error("Erro ao criar orçamento:", error);
  return { erro: "falha" };
}

export async function criarOrcamento(formData: FormData) {
  const { supabase, user } = await usuarioLogado();
  if (!user) redirect("/login");

  const escolha = PONTOS_DE_PARTIDA.find((p) => p.id === formData.get("ponto"));
  const r = await criarNoBanco(supabase, user.id, escolha?.modo ?? "detalhado", escolha?.unidadePadrao ?? "unidade");

  if ("erro" in r) redirect(r.erro === "limite" ? "/painel/orcamentos/novo?limite=1" : "/painel/orcamentos/novo?erro=1");

  revalidatePath("/painel/orcamentos");
  redirect(`/painel/orcamentos/${r.id}`);
}

// ---------- Criar já montado (etapas: serviços -> materiais) ----------

export async function criarOrcamentoMontado(
  ponto: string | null,
  itens: DadosParaSalvar["itens"],
): Promise<{ ok: true; id: string } | { ok: false; mensagem: string; limite?: boolean }> {
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };

  const escolha = PONTOS_DE_PARTIDA.find((p) => p.id === ponto);
  const modo: ModoExibicao = escolha?.modo ?? "detalhado";
  const unidadePadrao: ValorUnidade = escolha?.unidadePadrao ?? "unidade";

  const dados: DadosParaSalvar = {
    clienteNome: "",
    clienteTelefone: "",
    data: hojeEmBrasilia(),
    status: "rascunho",
    modo,
    valorFechadoCentavos: null,
    unidadePadrao,
    itens,
  };

  // Confere os itens ANTES de criar: criar gasta 1 orçamento grátis, então só cria se for dar certo.
  const problema = conferir(dados);
  const validacao = validarOrcamento({ clienteNome: "", status: "rascunho", modo, valorFechadoCentavos: null, itens });
  if (problema || !semErros(validacao)) {
    return { ok: false, mensagem: (problema ?? "Confira os pontos destacados.") + " Confira quantidades e preços." };
  }

  const criado = await criarNoBanco(supabase, user.id, modo, unidadePadrao);
  if ("erro" in criado) {
    return criado.erro === "limite"
      ? { ok: false, mensagem: "Você usou seus 5 orçamentos grátis.", limite: true }
      : { ok: false, mensagem: "Não foi possível criar o orçamento. Tente novamente." };
  }

  // Mesmo salvamento do editor (inclui lembrar o preço dos materiais).
  // Se falhar aqui, o orçamento fica salvo em branco (não apagamos: o crédito grátis já foi usado).
  const r = await salvarOrcamento(criado.id, dados);
  if (!r.ok) {
    return { ok: false, mensagem: "O orçamento foi criado, mas os itens não salvaram. Abra-o em Orçamentos e tente de novo." };
  }
  return { ok: true, id: criado.id };
}

// ---------- Excluir ----------

// Apaga o orçamento e os itens dele (os itens saem junto, "on delete cascade").
// A segurança do banco só deixa apagar os orçamentos do próprio usuário.
export async function excluirOrcamento(id: string): Promise<{ ok: boolean; mensagem?: string }> {
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, mensagem: "Orçamento inválido." };
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };

  const { error, count } = await supabase
    .from("orcamentos")
    .delete({ count: "exact" })
    .eq("id", id)
    .eq("usuario_id", user.id);

  if (error || count === 0) {
    if (error) console.error("Erro ao excluir orçamento:", error);
    return { ok: false, mensagem: "Não foi possível excluir o orçamento." };
  }

  revalidatePath("/painel/orcamentos", "layout");
  return { ok: true };
}

// ---------- Salvar (editor) ----------

export type DadosParaSalvar = {
  clienteNome: string;
  clienteTelefone: string;
  data: string;
  status: StatusOrcamento;
  modo: ModoExibicao;
  valorFechadoCentavos: number | null;
  unidadePadrao: ValorUnidade | null;
  itens: {
    descricao: string;
    quantidadeMil: number;
    unidade: string;
    valorUnitarioCentavos: number | null;
    servicoId: string | null; // uso interno: serviço do catálogo
    faixa: FaixaItem | null; // uso interno: faixa usada
    material: string | null; // uso interno: identificador do material (null = serviço)
    lembrarPreco: boolean; // preço do material digitado/alterado nesta edição
  }[];
};

export type ResultadoSalvar =
  | { ok: true; mensagem: string }
  | { ok: false; mensagem: string; validacao?: ResultadoValidacao };

const inteiroEntre = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max;

// Os dados vêm do navegador: confere tipo e limite de tudo antes de usar.
function conferir(d: DadosParaSalvar): string | null {
  if (typeof d !== "object" || d === null || !Array.isArray(d.itens)) return "Dados inválidos.";
  if (typeof d.clienteNome !== "string" || d.clienteNome.length > 200) return "Nome do cliente inválido.";
  if (typeof d.clienteTelefone !== "string" || soDigitos(d.clienteTelefone).length > 13) return "Telefone inválido.";
  if (typeof d.data !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d.data) || isNaN(Date.parse(d.data))) return "Data inválida.";
  if (d.status !== "rascunho" && d.status !== "final") return "Situação inválida.";
  if (d.modo !== "detalhado" && d.modo !== "valor_fechado") return "Modo de exibição inválido.";
  if (d.valorFechadoCentavos !== null && !inteiroEntre(d.valorFechadoCentavos, 1, VALOR_MAX_CENTAVOS)) {
    return "Valor fechado inválido.";
  }
  if (d.unidadePadrao !== null && !ehUnidade(d.unidadePadrao)) return "Unidade padrão inválida.";
  if (d.itens.length > 300) return "Itens demais neste orçamento.";
  for (const i of d.itens) {
    if (typeof i !== "object" || i === null) return "Item inválido.";
    if (typeof i.descricao !== "string" || i.descricao.length > 500) return "Descrição de item inválida.";
    if (!inteiroEntre(i.quantidadeMil, 1, QUANTIDADE_MAX_MIL)) return "Quantidade de item inválida.";
    if (i.valorUnitarioCentavos !== null && !inteiroEntre(i.valorUnitarioCentavos, 0, VALOR_MAX_CENTAVOS)) {
      return "Valor de item inválido.";
    }
    if (i.servicoId !== null && (typeof i.servicoId !== "string" || !/^[0-9a-f-]{36}$/i.test(i.servicoId))) {
      return "Serviço de item inválido.";
    }
    if (i.faixa !== null && !ehFaixaItem(i.faixa)) return "Faixa de item inválida.";
    if (i.material !== null && (typeof i.material !== "string" || !i.material.trim() || i.material.length > 200)) {
      return "Material de item inválido.";
    }
    if (typeof i.lembrarPreco !== "boolean") return "Item inválido.";
  }
  return null;
}

export async function salvarOrcamento(id: string, d: DadosParaSalvar): Promise<ResultadoSalvar> {
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo para salvar." };

  const problema = conferir(d);
  if (problema) return { ok: false, mensagem: problema };

  const validacao = validarOrcamento({
    clienteNome: d.clienteNome,
    status: d.status,
    modo: d.modo,
    valorFechadoCentavos: d.valorFechadoCentavos,
    itens: d.itens,
  });
  if (!semErros(validacao)) {
    return { ok: false, mensagem: "Confira os pontos destacados.", validacao };
  }

  const { error } = await supabase.rpc("salvar_orcamento", {
    p_id: id,
    p_orcamento: {
      cliente_nome: d.clienteNome.trim(),
      cliente_telefone: soDigitos(d.clienteTelefone),
      data: d.data,
      status: d.status,
      modo_exibicao: d.modo,
      valor_fechado_centavos: d.valorFechadoCentavos,
      unidade_padrao: d.unidadePadrao,
    },
    p_itens: d.itens.map((i, ordem) => ({
      ordem,
      descricao: i.descricao.trim(),
      quantidade: (i.quantidadeMil / 1000).toFixed(3), // texto exato, sem float no banco
      unidade: i.unidade,
      valor_unitario_centavos: i.valorUnitarioCentavos,
      servico_id: i.servicoId,
      faixa: i.servicoId ? i.faixa : null,
      material: i.material ? chaveMaterial(i.material) : null,
    })),
  });

  if (error) {
    console.error("Erro ao salvar orçamento:", error);
    if (error.message.includes("orcamento_nao_encontrado")) {
      return { ok: false, mensagem: "Orçamento não encontrado." };
    }
    return { ok: false, mensagem: "Não foi possível salvar. Tente novamente em instantes." };
  }

  const avisoPrecos = await lembrarPrecos(supabase, user.id, d.itens);

  revalidatePath("/painel/orcamentos", "layout");
  revalidatePath("/painel/precos");
  return {
    ok: true,
    mensagem: (d.status === "final" ? "Orçamento finalizado e salvo!" : "Rascunho salvo.") + avisoPrecos,
  };
}

// Depois de salvar: guarda o preço dos materiais que foram digitados/alterados agora
// e que estão diferentes do preço lembrado. Abrir um orçamento antigo sem mexer não muda nada.
async function lembrarPrecos(
  supabase: Awaited<ReturnType<typeof createClient>>,
  usuarioId: string,
  itens: DadosParaSalvar["itens"],
): Promise<string> {
  const candidatos = itens
    .filter((i) => i.material && i.lembrarPreco && i.valorUnitarioCentavos !== null)
    .map((i) => ({ ...i, material: chaveMaterial(i.material!) }));
  if (!candidatos.length) return "";

  const { data: atuais, error: erroLeitura } = await supabase
    .from("precos_materiais")
    .select("material, preco_centavos")
    .eq("usuario_id", usuarioId)
    .in("material", [...new Set(candidatos.map((c) => c.material))]);
  if (erroLeitura) {
    console.error("Erro ao ler preços lembrados:", erroLeitura);
    return " (Os preços dos materiais não foram lembrados.)";
  }

  const lembrados = Object.fromEntries((atuais ?? []).map((a) => [a.material, { precoCentavos: Number(a.preco_centavos) }]));
  const novos = precosParaLembrar(candidatos, lembrados);
  if (!novos.length) return "";

  const agora = new Date().toISOString();
  const { error } = await supabase.from("precos_materiais").upsert(
    novos.map((p) => ({
      usuario_id: usuarioId,
      material: p.chave,
      nome: p.nome.slice(0, 200),
      unidade: p.unidade,
      preco_centavos: p.precoCentavos,
      atualizado_em: agora,
    })),
    { onConflict: "usuario_id,material" },
  );
  if (error) {
    console.error("Erro ao lembrar preços:", error);
    return " (Os preços dos materiais não foram lembrados.)";
  }
  return "";
}

// ---------- Etapa "Finalizar orçamento" ----------

export type ResultadoFinalizar = { ok: true; mensagem: string } | { ok: false; mensagem: string; problemas?: string[] };

// Salva valores, pagamento e opções do PDF. Os itens não são tocados.
// acao "rascunho": só guarda (Voltar / Visualizar). acao "enviar": também marca o orçamento como final.
// O total é recalculado aqui a partir do banco: o navegador não decide valores.
export async function salvarFinalizacao(
  id: string,
  cliente: { nome: string; telefone: string },
  f: Finalizacao,
  acao: "rascunho" | "enviar",
  usarComoPadrao: boolean,
): Promise<ResultadoFinalizar> {
  const { supabase, user } = await usuarioLogado();
  if (!user) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo para salvar." };
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, mensagem: "Orçamento inválido." };
  if (acao !== "rascunho" && acao !== "enviar") return { ok: false, mensagem: "Ação inválida." };
  if (typeof cliente !== "object" || cliente === null || typeof cliente.nome !== "string" || cliente.nome.length > 200) {
    return { ok: false, mensagem: "Nome do cliente inválido." };
  }
  if (typeof cliente.telefone !== "string" || soDigitos(cliente.telefone).length > 13) return { ok: false, mensagem: "Telefone inválido." };
  const problema = conferirFinalizacao(f);
  if (problema) return { ok: false, mensagem: problema };

  const orcamento = await buscarOrcamento(supabase, user.id, id);
  if (!orcamento) return { ok: false, mensagem: "Orçamento não encontrado." };

  const valores = calcularValores({
    baseCentavos: totalCliente(orcamento.modo, orcamento.valorFechadoCentavos, orcamento.itens),
    maoObraCentavos: f.maoObraCentavos ?? 0,
    deslocamentoCentavos: f.deslocamentoCentavos,
    notaFiscal: f.notaFiscal,
  });
  if (valores.totalCentavos > VALOR_MAX_CENTAVOS * 10) return { ok: false, mensagem: "Total grande demais." };

  const problemas: string[] = [];
  const erroCondicao = validarCondicao(valores.totalCentavos, f.condicao);
  if (erroCondicao) problemas.push(erroCondicao);
  if (acao === "enviar") {
    const v = validarOrcamento({
      clienteNome: cliente.nome,
      status: "final",
      modo: orcamento.modo,
      valorFechadoCentavos: orcamento.valorFechadoCentavos,
      itens: orcamento.itens,
    });
    problemas.push(...v.geral);
    if (Object.keys(v.itens).length) problemas.push("Há itens incompletos: volte à etapa anterior e confira os preços.");
    if (valores.totalCentavos <= 0) problemas.push("O total precisa ser maior que zero.");
    if (f.formas.length === 0) problemas.push("Escolha pelo menos uma forma de pagamento.");
  }
  if (problemas.length) return { ok: false, mensagem: "Confira antes de continuar:", problemas };

  const { error } = await supabase.rpc("salvar_finalizacao", {
    p_id: id,
    p_dados: {
      ...paraBanco(f, valores.totalCentavos),
      cliente_nome: cliente.nome.trim(),
      cliente_telefone: soDigitos(cliente.telefone),
      status: acao === "enviar" ? "final" : null, // null = mantém a situação atual
    },
    p_recebimentos: montarRecebimentos(valores.totalCentavos, f.condicao).map((r) => ({
      tipo: r.tipo,
      numero: r.numero,
      vencimento: r.vencimento,
      valor_centavos: r.valorCentavos,
    })),
  });
  if (error) {
    console.error("Erro ao salvar finalização:", error);
    if (error.message.includes("orcamento_aprovado")) {
      return {
        ok: false,
        mensagem: "O cliente já aprovou este orçamento, então valores e pagamento estão travados. Para mudar, desfaça a aprovação na prévia.",
      };
    }
    if (error.code === "PGRST202" || error.message.includes("salvar_finalizacao")) {
      return { ok: false, mensagem: "Rode o arquivo 007_finalizar_orcamento.sql no Supabase para liberar esta etapa." };
    }
    return { ok: false, mensagem: "Não foi possível salvar. Tente novamente em instantes." };
  }

  let aviso = "";
  if (usarComoPadrao) {
    const config = await buscarConfiguracoes(supabase, user.id);
    const r = await salvarPadroes({ validadeDias: config.validadeDias, incluirDadosPagamento: f.incluirDadosPagamento, pdf: f.pdf });
    if (!r.ok) aviso = " (As opções não viraram padrão: tente de novo.)";
  }

  revalidatePath("/painel/orcamentos", "layout");
  return { ok: true, mensagem: (acao === "enviar" ? "Orçamento finalizado!" : "Salvo.") + aviso };
}
