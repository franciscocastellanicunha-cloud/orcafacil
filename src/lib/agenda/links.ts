// Links de ação rápida: ligar, WhatsApp e mapa. Sem API, só links.
import { dataBR, horaFalada } from "./datas.ts";

// Telefone brasileiro -> formato internacional "55DDNUMERO". null se não der para usar.
export function telefoneInternacional(telefone: string): string | null {
  let d = telefone.replace(/\D/g, "");
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1); // 0 de discagem
  if (d.length !== 10 && d.length !== 11) return null;
  if (!/^[1-9]{2}/.test(d)) return null;
  return `55${d}`;
}

export function linkLigar(telefone: string) {
  const t = telefoneInternacional(telefone);
  return t ? `tel:+${t}` : null;
}

// Mensagem pronta do WhatsApp. Texto num lugar só, para editar fácil.
export function mensagemConfirmacao(a: { clienteNome: string; data: string; hora: string; eletricista: string }) {
  const ola = a.clienteNome.trim() ? `Olá, ${a.clienteNome.trim().split(/\s+/)[0]}!` : "Olá!";
  const assinatura = a.eletricista.trim() ? ` — ${a.eletricista.trim()}` : "";
  return `${ola} Confirmando nosso horário em ${dataBR(a.data)} às ${horaFalada(a.hora)}.${assinatura}`;
}

export function linkWhatsApp(telefone: string, mensagem: string) {
  const t = telefoneInternacional(telefone);
  return t ? `https://wa.me/${t}?text=${encodeURIComponent(mensagem)}` : null;
}

export function linkMapa(endereco: string) {
  return endereco.trim()
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(endereco.trim())}`
    : null;
}
