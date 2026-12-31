import { Suspense } from "react";
import { PaginaDocumento } from "../pagina-documento";

export const metadata = { title: "Termos de Uso | OrçaSempre" };

export default function Pagina({ searchParams }: PageProps<"/termos">) {
  return (
    <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
      <Conteudo searchParams={searchParams} />
    </Suspense>
  );
}

async function Conteudo({ searchParams }: Pick<PageProps<"/termos">, "searchParams">) {
  const { versao } = await searchParams;
  return <PaginaDocumento tipo="termos" versaoPedida={versao} />;
}
