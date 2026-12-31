// Service worker mínimo do OrçaSempre: só serve para mostrar o aviso de lembrete
// (no Android o Chrome exige isto) e abrir o compromisso ao tocar no aviso.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const link = (e.notification.data && e.notification.data.link) || "/painel/agenda";
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((janelas) => {
      for (const j of janelas) {
        if ("focus" in j) {
          j.navigate(link);
          return j.focus();
        }
      }
      return self.clients.openWindow(link);
    }),
  );
});
