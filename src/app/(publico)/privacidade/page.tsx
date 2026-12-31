import { Suspense } from "react";
import { PaginaDocumento } from "../pagina-documento";

export const metadata = { title: "Política de Privacidade | OrçaSempre" };

export default function Pagina({ searchParams }: PageProps<"/privacidade">) {
  return (
    <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
      <Conteudo searchParams={searchParams} />
    </Suspense>
  );
}

async function Conteudo({ searchParams }: Pick<PageProps<"/privacidade">, "searchParams">) {
  const { versao } = await searchParams;
  return <PaginaDocumento tipo="privacidade" versaoPedida={versao} />;
}
