// Dados de quem paga a assinatura: conferidos na tela (para avisar na hora) e de novo no servidor.
import { documentoValido, emailValido, limparDocumento, mascararDocumento, type TipoDocumento } from "../formatos.ts";

// CPF tem 11 números; acima disso (ou com letra, no CNPJ novo) é CNPJ.
export function tipoDoDocumento(valor: string): TipoDocumento {
  const bruto = valor.toUpperCase().replace(/[^0-9A-Z]/g, "");
  return bruto.length > 11 || /[A-Z]/.test(bruto) ? "cnpj" : "cpf";
}

export function mascararPagador(valor: string) {
  return mascararDocumento(tipoDoDocumento(valor), valor);
}

export type DadosPagador = { nome: string; email: string; documento: string };
export type ErrosPagador = Partial<Record<keyof DadosPagador, string>>;

export function conferirPagador(d: DadosPagador): { erros: ErrosPagador; documentoLimpo: string } {
  const erros: ErrosPagador = {};
  const nome = d.nome.trim();
  if (nome.length < 3 || !nome.includes(" ")) erros.nome = "Escreva nome e sobrenome (ou o nome da empresa).";
  else if (nome.length > 100) erros.nome = "Nome muito longo.";

  if (!emailValido(d.email)) erros.email = "E-mail inválido.";

  const tipo = tipoDoDocumento(d.documento);
  const documentoLimpo = limparDocumento(tipo, d.documento);
  if (!documentoValido(tipo, d.documento)) erros.documento = tipo === "cpf" ? "CPF inválido. Confira os números." : "CNPJ inválido. Confira os números.";

  return { erros, documentoLimpo };
}
