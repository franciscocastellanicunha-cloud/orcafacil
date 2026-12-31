import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { DOCUMENTOS, documentoDoFornecedor, TEXTO_FALTANDO } from "@/lib/legal/documento";
import { buscarFornecedor } from "@/lib/legal/dados";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Sobre o OrçaSempre | OrçaSempre" };

// Quem fornece o serviço. Os dados vêm de /admin > Fornecedor (nada é inventado).
export default function SobrePage() {
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Sobre o OrçaSempre</h1>
        <p className="text-slate-700">Orçamentos, agenda e financeiro para eletricistas autônomos.</p>
      </header>
      <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
        <Conteudo />
      </Suspense>
    </div>
  );
}

function Item({ rotulo, valor, children }: { rotulo: string; valor: string; children?: ReactNode }) {
  return (
    <div className="grid gap-0.5 py-3 sm:grid-cols-[12rem_1fr] sm:gap-3">
      <dt className="text-sm font-medium text-slate-600">{rotulo}</dt>
      <dd className="text-slate-900">
        {valor ? children ?? valor : <em className="rounded bg-amber-100 px-1 not-italic text-amber-900">{TEXTO_FALTANDO}</em>}
      </dd>
    </div>
  );
}

async function Conteudo() {
  const supabase = await createClient();
  const f = await buscarFornecedor(supabase);
  if (!f) return <p className="text-slate-600">Informações indisponíveis no momento.</p>;

  const telefoneLink = f.telefone.replace(/\D/g, "");
  return (
    <>
      <section>
        <h2 className="text-xl font-bold text-slate-900">Informações de quem fornece o serviço</h2>
        <dl className="mt-1 divide-y divide-slate-100">
          <Item rotulo="Nome fantasia" valor={f.nomeFantasia} />
          <Item rotulo={f.tipoPessoa === "fisica" ? "Nome do responsável" : "Nome empresarial"} valor={f.nomeEmpresarial} />
          <Item rotulo={f.tipoPessoa === "fisica" ? "CPF" : "CNPJ"} valor={documentoDoFornecedor(f).replace(/^(CPF|CNPJ) /, "")} />
          <Item rotulo="Endereço" valor={f.endereco} />
          <Item rotulo="E-mail de atendimento" valor={f.email}>
            <a href={`mailto:${f.email}`} className="font-medium text-blue-700 hover:underline">
              {f.email}
            </a>
          </Item>
          <Item rotulo="Telefone / WhatsApp" valor={f.telefone}>
            {telefoneLink.length >= 10 ? (
              <a href={`tel:${telefoneLink}`} className="font-medium text-blue-700 hover:underline">
                {f.telefone}
              </a>
            ) : (
              f.telefone
            )}
          </Item>
          <Item rotulo="Responsável pelo serviço" valor={f.responsavel} />
          <Item rotulo="Encarregado de dados (LGPD)" valor={f.encarregado || f.responsavel} />
        </dl>
      </section>

      <section>
        <h2 className="text-xl font-bold text-slate-900">Documentos</h2>
        <ul className="mt-2 grid gap-2 sm:grid-cols-3">
          {Object.values(DOCUMENTOS).map((d) => (
            <li key={d.caminho}>
              <Link
                href={d.caminho}
                className="flex min-h-12 items-center justify-center rounded-xl px-3 text-center font-semibold text-blue-700 ring-1 ring-blue-200 hover:bg-blue-50"
              >
                {d.titulo}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
