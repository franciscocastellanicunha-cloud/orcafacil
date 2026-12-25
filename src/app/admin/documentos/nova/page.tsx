import { Suspense } from "react";
import Link from "next/link";
import { DOCUMENTOS, ehTipoDocumento } from "@/lib/legal/documento";
import { buscarDocumento } from "@/lib/legal/dados";
import { exigirAdmin } from "../../guarda";
import { FormNovaVersao } from "./form-nova-versao";

export default function NovaVersaoPage({ searchParams }: PageProps<"/admin/documentos/nova">) {
  return (
    <>
      <Link href="/admin/documentos" className="text-sm font-medium text-blue-700 hover:underline">
        ← Documentos
      </Link>
      <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Conteudo({ searchParams }: Pick<PageProps<"/admin/documentos/nova">, "searchParams">) {
  const { tipo } = await searchParams;
  const { supabase } = await exigirAdmin();
  if (!ehTipoDocumento(tipo)) return <p className="text-red-700">Escolha o documento na lista.</p>;
  const atual = await buscarDocumento(supabase, tipo);
  return (
    <>
      <h1 className="text-2xl font-bold text-slate-900">Nova versão: {DOCUMENTOS[tipo].titulo}</h1>
      <FormNovaVersao tipo={tipo} versaoAtual={atual?.versao ?? 0} tituloInicial={atual?.titulo ?? DOCUMENTOS[tipo].titulo} conteudoInicial={atual?.conteudo ?? ""} />
    </>
  );
}
