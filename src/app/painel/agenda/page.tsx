import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { listarCompromissos, type Compromisso } from "@/lib/agenda/dados";
import { diaMes, hojeEmBrasilia, inicioDaSemana, nomeCurtoDoDia, rotuloDoDia, somarDias } from "@/lib/agenda/datas";
import { agruparPorDia } from "@/lib/agenda/regras";
import { statusAtivo } from "@/lib/agenda/tipos";
import { createClient } from "@/lib/supabase/server";
import { AvisoLembretes } from "./aviso-lembretes";
import { CartaoCompromisso } from "./cartao-compromisso";

export const metadata = { title: "Agenda | OrçaSempre" };

const DIAS_PROXIMOS = 60;
const ehData = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v));

export default function AgendaPage({ searchParams }: PageProps<"/painel/agenda">) {
  return (
    <Suspense fallback={<p className="text-slate-600">Carregando agenda...</p>}>
      <Conteudo searchParams={searchParams} />
    </Suspense>
  );
}

async function Conteudo({ searchParams }: Pick<PageProps<"/painel/agenda">, "searchParams">) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const params = await searchParams;
  const semana = params.visao === "semana";
  const hoje = hojeEmBrasilia();
  const diaEscolhido = ehData(params.dia) ? params.dia : hoje;

  return (
    <div className="space-y-4 pb-24">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-slate-900">Agenda</h1>
        <div className="flex rounded-lg bg-slate-200 p-1 text-sm font-medium" role="tablist">
          <Link
            href="/painel/agenda"
            role="tab"
            aria-selected={!semana}
            className={`rounded-md px-3 py-1.5 ${!semana ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}
          >
            Próximos
          </Link>
          <Link
            href={`/painel/agenda?visao=semana&dia=${diaEscolhido}`}
            role="tab"
            aria-selected={semana}
            className={`rounded-md px-3 py-1.5 ${semana ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}
          >
            Semana
          </Link>
        </div>
      </div>

      <AvisoLembretes />

      {semana ? (
        <VisaoSemana userId={user.id} hoje={hoje} dia={diaEscolhido} />
      ) : (
        <VisaoProximos userId={user.id} hoje={hoje} />
      )}

      {/* Botão flutuante */}
      <Link
        href={semana ? `/painel/agenda/novo?data=${diaEscolhido}` : "/painel/agenda/novo"}
        className="fixed bottom-20 right-4 z-20 sm:bottom-5 flex min-h-12 items-center rounded-full bg-blue-700 px-5 text-base font-semibold text-white shadow-lg hover:bg-blue-800 sm:right-8"
      >
        + Novo compromisso
      </Link>
    </div>
  );
}

function Vazio({ data }: { data?: string }) {
  return (
    <div className="rounded-2xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-200">
      <p className="text-3xl" aria-hidden>
        📅
      </p>
      <p className="mt-2 text-slate-700">Nenhum compromisso por aqui. Que tal agendar sua próxima visita?</p>
      <Link
        href={data ? `/painel/agenda/novo?data=${data}` : "/painel/agenda/novo"}
        className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-blue-700 px-4 font-semibold text-white hover:bg-blue-800"
      >
        Agendar compromisso
      </Link>
    </div>
  );
}

function Erro() {
  return (
    <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
      Não foi possível carregar a agenda. Se for a primeira vez, rode o SQL 005_agenda.sql no Supabase.
    </p>
  );
}

function ListaDoDia({ itens }: { itens: Compromisso[] }) {
  return (
    <ul className="space-y-2">
      {itens.map((c) => (
        <li key={c.id}>
          <CartaoCompromisso c={c} />
        </li>
      ))}
    </ul>
  );
}

// "Hoje / próximos dias": agrupado por dia.
async function VisaoProximos({ userId, hoje }: { userId: string; hoje: string }) {
  const supabase = await createClient();
  const lista = await listarCompromissos(supabase, userId, { de: hoje, ate: somarDias(hoje, DIAS_PROXIMOS) });
  if (!lista) return <Erro />;
  if (!lista.length) return <Vazio />;
  const grupos = agruparPorDia(lista, hoje);
  return (
    <div className="space-y-5">
      {grupos.map((g) => (
        <section key={g.data}>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-600">{g.rotulo}</h2>
          <ListaDoDia itens={g.itens} />
        </section>
      ))}
    </div>
  );
}

// "Semana": faixa com 7 dias; tocar num dia mostra os compromissos dele.
async function VisaoSemana({ userId, hoje, dia }: { userId: string; hoje: string; dia: string }) {
  const inicio = inicioDaSemana(dia);
  const dias = Array.from({ length: 7 }, (_, i) => somarDias(inicio, i));
  const supabase = await createClient();
  const lista = await listarCompromissos(supabase, userId, { de: inicio, ate: dias[6] });
  if (!lista) return <Erro />;

  const contagem = new Map<string, number>();
  for (const c of lista) if (statusAtivo(c.status)) contagem.set(c.data, (contagem.get(c.data) ?? 0) + 1);
  const doDia = lista.filter((c) => c.data === dia);
  const link = (d: string) => `/painel/agenda?visao=semana&dia=${d}`;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1">
        <Link href={link(somarDias(inicio, -7))} aria-label="Semana anterior" className="flex h-11 w-8 shrink-0 items-center justify-center rounded-lg text-xl text-slate-600 hover:bg-slate-200">
          ‹
        </Link>
        <div className="grid flex-1 grid-cols-7 gap-1">
          {dias.map((d) => {
            const escolhido = d === dia;
            const qtd = contagem.get(d) ?? 0;
            return (
              <Link
                key={d}
                href={link(d)}
                aria-current={escolhido ? "date" : undefined}
                className={`flex flex-col items-center rounded-lg py-1.5 text-xs ${
                  escolhido ? "bg-blue-700 text-white" : d === hoje ? "bg-blue-50 text-blue-800 ring-1 ring-blue-200" : "bg-white text-slate-700 ring-1 ring-slate-200"
                }`}
              >
                <span>{nomeCurtoDoDia(d)}</span>
                <span className="text-base font-bold">{d.slice(8)}</span>
                <span className={`h-1.5 w-1.5 rounded-full ${qtd ? (escolhido ? "bg-white" : "bg-blue-600") : "bg-transparent"}`} aria-label={qtd ? `${qtd} compromisso(s)` : undefined} />
              </Link>
            );
          })}
        </div>
        <Link href={link(somarDias(inicio, 7))} aria-label="Próxima semana" className="flex h-11 w-8 shrink-0 items-center justify-center rounded-lg text-xl text-slate-600 hover:bg-slate-200">
          ›
        </Link>
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-600">
          {rotuloDoDia(dia, hoje)}
          {rotuloDoDia(dia, hoje) !== `${nomeCurtoDoDia(dia)}, ${diaMes(dia)}` && ` · ${diaMes(dia)}`}
        </h2>
        {dia !== hoje && (
          <Link href={link(hoje)} className="text-sm font-medium text-blue-700 hover:underline">
            Ir para hoje
          </Link>
        )}
      </div>

      {doDia.length ? <ListaDoDia itens={doDia} /> : <Vazio data={dia} />}
    </div>
  );
}
