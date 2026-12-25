"use client";

// "Salvar PDF": abre a tela de impressão do celular/computador; lá se escolhe "Salvar como PDF".
export function BotaoImprimir({ children = "📄 Baixar PDF" }: { children?: React.ReactNode }) {
  return (
    <button type="button" onClick={() => window.print()} className="min-h-12 w-full rounded-lg bg-blue-700 px-4 font-semibold text-white hover:bg-blue-800">
      {children}
    </button>
  );
}
