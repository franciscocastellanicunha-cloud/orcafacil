// Canal de envio "navegador" (Fase 1): aviso do sistema no aparelho onde o app está aberto.
// Roda só no navegador. Para WhatsApp (Fase 2), criar outro CanalLembrete no servidor.
import type { AvisoLembrete, CanalLembrete } from "./lembretes.ts";

export const SW_LEMBRETES = "/sw-lembretes.js";

export function notificacoesSuportadas() {
  return typeof window !== "undefined" && "Notification" in window;
}

export function permissaoNotificacao(): NotificationPermission | "indisponivel" {
  return notificacoesSuportadas() ? Notification.permission : "indisponivel";
}

// Registra o service worker (necessário para avisos no Android). Falhar não é grave.
export async function prepararServiceWorker() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  try {
    return await navigator.serviceWorker.register(SW_LEMBRETES);
  } catch {
    return null;
  }
}

export const canalNavegador: CanalLembrete = {
  nome: "navegador",
  disponivel: () => permissaoNotificacao() === "granted",
  async enviar(aviso: AvisoLembrete) {
    if (permissaoNotificacao() !== "granted") return false;
    const opcoes: NotificationOptions = {
      body: aviso.corpo,
      tag: `lembrete-${aviso.compromissoId}`, // o mesmo compromisso não empilha avisos
      icon: "/favicon.ico",
      data: { link: aviso.link },
    };
    try {
      const reg = await prepararServiceWorker();
      if (reg) {
        await reg.showNotification(aviso.titulo, opcoes);
        return true;
      }
      const n = new Notification(aviso.titulo, opcoes);
      n.onclick = () => {
        window.focus();
        window.location.href = aviso.link;
      };
      return true;
    } catch {
      return false;
    }
  },
};
