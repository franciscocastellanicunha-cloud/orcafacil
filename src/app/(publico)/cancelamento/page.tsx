import { Suspense } from "react";
import { PaginaDocumento } from "../pagina-documento";

export const metadata = { title: "Regras de Cancelamento | OrçaSempre" };

export default function Pagina({ searchParams }: PageProps<"/cancelamento">) {
  return (
    <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
      <Conteudo searchParams={searchParams} />
    </Suspense>
  );
}

async function Conteudo({ searchParams }: Pick<PageProps<"/cancelamento">, "searchParams">) {
  const { versao } = await searchParams;
  return <PaginaDocumento tipo="cancelamento" versaoPedida={versao} />;
}
