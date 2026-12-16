import Link from "next/link";

// Topo das telas de preços: volta para "Meu negócio" e troca entre Serviços e Materiais.
export function TopoPrecos({ atual }: { atual: "servicos" | "materiais" }) {
  const opcoes = [
    { chave: "servicos", href: "/painel/servicos", rotulo: "🛠️ Serviços" },
    { chave: "materiais", href: "/painel/precos", rotulo: "🧰 Materiais" },
  ] as const;
  return (
    <div className="space-y-3">
      <div>
        <Link href="/painel/negocio" className="text-sm font-medium text-blue-700 hover:underline">
          ← Meu negócio
        </Link>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Meus preços</h1>
      </div>
      <div className="grid grid-cols-2 rounded-lg bg-slate-200 p-1 text-sm font-medium" role="tablist">
        {opcoes.map((o) => (
          <Link
            key={o.chave}
            href={o.href}
            role="tab"
            aria-selected={atual === o.chave}
            className={`flex min-h-10 items-center justify-center rounded-md ${
              atual === o.chave ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
            }`}
          >
            {o.rotulo}
          </Link>
        ))}
      </div>
    </div>
  );
}
