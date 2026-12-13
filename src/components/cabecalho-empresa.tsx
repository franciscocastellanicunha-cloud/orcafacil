import type { DadosEmpresa } from "@/lib/empresa";
import { mascararDocumento, mascararTelefone } from "@/lib/formatos";

// Seção de identificação do profissional/empresa no topo do orçamento.
// Recebe os dados de buscarDadosEmpresa() — o usuário nunca digita isso no orçamento.
// Usa só HTML + Tailwind simples para servir também de base ao PDF.
export function CabecalhoEmpresa({ dados }: { dados: DadosEmpresa }) {
  const documento = dados.documento
    ? `${dados.documentoTipo.toUpperCase()}: ${mascararDocumento(dados.documentoTipo, dados.documento)}`
    : null;

  const contatos = [
    dados.responsavel && `Responsável: ${dados.responsavel}`,
    dados.telefone && mascararTelefone(dados.telefone),
    dados.emailComercial,
    dados.instagram,
  ].filter(Boolean) as string[];

  return (
    <header className="flex items-center gap-4 border-b border-slate-200 pb-4">
      {dados.logoUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- imagem do Storage, também usada no PDF
        <img
          src={dados.logoUrl}
          alt={`Logo de ${dados.nomeEmpresa || "empresa"}`}
          className="h-20 w-20 shrink-0 rounded-lg object-contain"
        />
      )}
      <div className="min-w-0 space-y-0.5">
        <p className="text-lg font-bold text-slate-900">{dados.nomeEmpresa || dados.responsavel}</p>
        {documento && <p className="text-sm text-slate-600">{documento}</p>}
        {contatos.length > 0 && <p className="text-sm text-slate-600">{contatos.join(" · ")}</p>}
      </div>
    </header>
  );
}
