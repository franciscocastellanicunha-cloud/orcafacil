// =====================================================================
// Configurações do site de vendas (página inicial). Pode editar à vontade.
// =====================================================================

// Endereço do site, usado na prévia do WhatsApp e no Google.
// Se tiver um domínio próprio, coloque na Vercel a variável NEXT_PUBLIC_SITE_URL
// (ex.: https://www.orcasempre.com.br) e não precisa mexer aqui.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://orcafacilapp.vercel.app").replace(/\/$/, "");

// Número do WhatsApp para dúvidas: só números, com 55 e DDD (ex.: "5561999998888").
// Vazio = o botão de WhatsApp não aparece no site.
export const WHATSAPP_DUVIDAS = "";

export const MENSAGEM_WHATSAPP = "Olá! Vi o site do OrçaSempre e tenho uma dúvida.";

export function linkWhatsAppDuvidas() {
  const n = WHATSAPP_DUVIDAS.replace(/\D/g, "");
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(MENSAGEM_WHATSAPP)}` : null;
}

// Bloco "Em breve": só aparece quando tiver pelo menos um item aqui.
// Coloque apenas o que já foi aprovado e que vai mesmo ser feito.
// Exemplo: { titulo: "Lembretes pelo WhatsApp", texto: "O cliente recebe o aviso da visita sozinho." }
export const EM_BREVE: { titulo: string; texto: string }[] = [];

// Depoimentos: a seção só aparece quando tiver pelo menos um relato REAL aqui,
// com autorização da pessoa. Nunca invente.
// Exemplo: { nome: "Carlos", cidade: "Taguatinga", texto: "..." }
export const DEPOIMENTOS: { nome: string; cidade: string; texto: string }[] = [];
