import { Suspense } from "react";
import { buscarFornecedor } from "@/lib/legal/dados";
import { exigirAdmin } from "../guarda";
import { FormFornecedor } from "./form-fornecedor";

export default function FornecedorPage() {
  return (
    <>
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Dados do fornecedor</h1>
        <p className="text-sm text-slate-600">
          Aparecem em &quot;Sobre o OrçaSempre&quot;, nos Termos, na Privacidade e nos comprovantes. Deixe em branco o que ainda não existe: nada é inventado.
        </p>
      </div>
      <Suspense fallback={<p className="text-slate-600">Carregando...</p>}>
        <Conteudo />
      </Suspense>
    </>
  );
}

async function Conteudo() {
  const { supabase } = await exigirAdmin();
  const f = await buscarFornecedor(supabase);
  if (!f) return <p className="text-red-700">Rode o SQL 010_legal.sql no Supabase.</p>;
  return <FormFornecedor inicial={f} />;
}
