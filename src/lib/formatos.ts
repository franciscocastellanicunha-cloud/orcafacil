// Máscaras e validações de CPF, CNPJ, telefone, Instagram e e-mail.
// Funções puras: rodam tanto no navegador (formulário) quanto no servidor (validação final).

export type TipoDocumento = "cpf" | "cnpj";

export function soDigitos(valor: string) {
  return valor.replace(/\D/g, "");
}

// CNPJ pode ter letras nas 12 primeiras posições (CNPJ alfanumérico, Receita Federal 2026).
function limparCnpj(valor: string) {
  const bruto = valor.toUpperCase().replace(/[^0-9A-Z]/g, "");
  let saida = "";
  for (const c of bruto) {
    if (saida.length >= 14) break;
    // As duas últimas posições (dígitos verificadores) são sempre números.
    if (saida.length >= 12 && !/\d/.test(c)) continue;
    saida += c;
  }
  return saida;
}

export function limparDocumento(tipo: TipoDocumento, valor: string) {
  return tipo === "cpf" ? soDigitos(valor).slice(0, 11) : limparCnpj(valor);
}

export function mascararDocumento(tipo: TipoDocumento, valor: string) {
  const v = limparDocumento(tipo, valor);
  if (tipo === "cpf") {
    return v
      .replace(/^(\d{3})(\d)/, "$1.$2")
      .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
      .replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
  }
  return v
    .replace(/^(\w{2})(\w)/, "$1.$2")
    .replace(/^(\w{2})\.(\w{3})(\w)/, "$1.$2.$3")
    .replace(/^(\w{2})\.(\w{3})\.(\w{3})(\w)/, "$1.$2.$3/$4")
    .replace(/\/(\w{4})(\d{1,2})$/, "/$1-$2");
}

function cpfValido(cpf: string) {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  const dv = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(cpf[i]) * (n + 1 - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return dv(9) === Number(cpf[9]) && dv(10) === Number(cpf[10]);
}

function cnpjValido(cnpj: string) {
  if (!/^[0-9A-Z]{12}\d{2}$/.test(cnpj) || /^(.)\1{13}$/.test(cnpj)) return false;
  // Valor de cada caractere = código ASCII - 48 (para números dá o próprio número).
  const dv = (n: number) => {
    let soma = 0;
    let peso = n - 7;
    for (let i = 0; i < n; i++) {
      soma += (cnpj.charCodeAt(i) - 48) * peso;
      peso = peso === 2 ? 9 : peso - 1;
    }
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  return dv(12) === Number(cnpj[12]) && dv(13) === Number(cnpj[13]);
}

export function documentoValido(tipo: TipoDocumento, valor: string) {
  const v = limparDocumento(tipo, valor);
  return tipo === "cpf" ? cpfValido(v) : cnpjValido(v);
}

export function mascararTelefone(valor: string) {
  const v = soDigitos(valor).slice(0, 11);
  if (v.length <= 2) return v.length ? `(${v}` : "";
  if (v.length <= 6) return `(${v.slice(0, 2)}) ${v.slice(2)}`;
  if (v.length <= 10) return `(${v.slice(0, 2)}) ${v.slice(2, 6)}-${v.slice(6)}`;
  return `(${v.slice(0, 2)}) ${v.slice(2, 7)}-${v.slice(7)}`;
}

// Fixo: 10 dígitos. Celular: 11 dígitos começando com 9 depois do DDD.
export function telefoneValido(valor: string) {
  const v = soDigitos(valor);
  if (!/^[1-9]{2}/.test(v)) return false;
  if (v.length === 10) return /^[2-8]$/.test(v[2]);
  if (v.length === 11) return v[2] === "9";
  return false;
}

// Aceita "@perfil", "perfil" ou o link do Instagram. Devolve "@perfil" ou null se inválido.
export function normalizarInstagram(valor: string): string | null {
  let v = valor.trim();
  if (!v) return "";
  const link = v.match(/instagram\.com\/([^/?#\s]+)/i);
  if (link) v = link[1];
  v = v.replace(/^@+/, "");
  if (!/^[A-Za-z0-9._]{1,30}$/.test(v)) return null;
  return `@${v.toLowerCase()}`;
}

export function emailValido(valor: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(valor.trim());
}
