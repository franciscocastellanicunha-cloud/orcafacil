"use client";

// Botões da prévia (não saem no PDF): salvar o PDF e enviar pelo WhatsApp.
// O PDF é gerado pelo próprio celular/navegador ("Salvar como PDF" na tela de impressão).
export function AcoesPdf({ linkWhatsApp, recemFinalizado }: { linkWhatsApp: string | null; recemFinalizado: boolean }) {
  return (
    <div className="space-y-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 print:hidden">
      {recemFinalizado && (
        <p role="status" className="rounded-lg border border-green-200 bg-green-50 px-3 py-2.5 text-sm text-green-800">
          ✓ Orçamento finalizado! Agora salve o PDF e envie para o cliente.
        </p>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => window.print()}
          className="min-h-12 rounded-lg bg-blue-700 px-4 font-semibold text-white hover:bg-blue-800"
        >
          📄 Salvar PDF
        </button>
        {linkWhatsApp ? (
          <a
            href={linkWhatsApp}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-12 items-center justify-center rounded-lg bg-green-700 px-4 font-semibold text-white hover:bg-green-800"
          >
            Enviar pelo WhatsApp
          </a>
        ) : (
          <p className="flex min-h-12 items-center justify-center rounded-lg bg-slate-100 px-3 text-center text-sm text-slate-600">
            Informe o WhatsApp do cliente para enviar por lá.
          </p>
        )}
      </div>
      <p className="text-xs text-slate-500">
        Em &quot;Salvar PDF&quot;, escolha <strong>Salvar como PDF</strong> como impressora. No WhatsApp, a mensagem já vai pronta: é só anexar o PDF salvo.
      </p>
    </div>
  );
}
