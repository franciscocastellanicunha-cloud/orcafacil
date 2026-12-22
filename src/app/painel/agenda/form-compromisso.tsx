"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import { CampoData } from "@/components/campo-data";
import { CampoHora } from "@/components/campo-hora";
import type { DadosCompromisso, ErrosCompromisso } from "@/lib/agenda/regras";
import { DURACOES, LEMBRETES, TIPOS } from "@/lib/agenda/tipos";
import { mascararTelefone, soDigitos } from "@/lib/formatos";
import { salvarCompromisso, verificarConflitos } from "./actions";

export type OpcaoOrcamento = { id: string; rotulo: string };

const inputBase =
  "w-full rounded-lg border bg-white px-3 py-2.5 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20";

function Chip({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={ativo}
      className={`min-h-11 rounded-full border px-3 text-sm font-medium transition ${
        ativo ? "border-blue-700 bg-blue-700 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
      }`}
    >
      {children}
    </button>
  );
}

function Erro({ texto }: { texto?: string }) {
  return texto ? <span className="mt-1 block text-xs text-red-600">{texto}</span> : null;
}

type Props = {
  id: string | null;
  inicial: DadosCompromisso;
  modo: "novo" | "editar" | "remarcar";
  orcamentos: OpcaoOrcamento[];
};

// O Next guarda o estado das telas visitadas. Sem isto, abrir "Novo compromisso" de novo
// (ou pelo "Agendar serviço" do orçamento) mostraria o formulário antigo, sem o preenchimento novo.
// A chave muda a cada vez que a tela é aberta e quando os dados iniciais mudam.
export function FormCompromisso(props: Props) {
  const { bfcacheId } = useRouter();
  return <Formulario key={`${bfcacheId}|${props.id}|${props.modo}|${JSON.stringify(props.inicial)}`} {...props} />;
}

function Formulario({ id, inicial, modo, orcamentos }: Props) {
  const router = useRouter();
  const [d, setD] = useState<DadosCompromisso>({ ...inicial, clienteTelefone: mascararTelefone(inicial.clienteTelefone) });
  const [tentou, setTentou] = useState(false);
  const [erros, setErros] = useState<ErrosCompromisso>({});
  const [avisosConflito, setAvisosConflito] = useState<string[]>([]);
  const [salvando, iniciar] = useTransition();
  const mudar = <K extends keyof DadosCompromisso>(campo: K, valor: DadosCompromisso[K]) => setD((v) => ({ ...v, [campo]: valor }));

  // Aviso amarelo de horário ocupado (não impede salvar).
  const { data, hora, duracaoMinutos } = d;
  useEffect(() => {
    let atual = true;
    const t = setTimeout(async () => {
      const lista = data && hora ? await verificarConflitos({ id, data, hora, duracaoMinutos }).catch(() => []) : [];
      if (atual) setAvisosConflito(lista);
    }, 400);
    return () => {
      atual = false;
      clearTimeout(t);
    };
  }, [id, data, hora, duracaoMinutos]);

  // Erros só aparecem depois de tentar salvar; somem quando o campo é corrigido.
  const errosLocais: ErrosCompromisso = {
    ...(d.titulo.trim() ? {} : { titulo: "Informe o título." }),
    ...(d.data ? {} : { data: "Informe a data (dia/mês/ano)." }),
    ...(d.hora ? {} : { hora: "Informe a hora (ex.: 14:00)." }),
    ...(d.clienteTelefone && !/^\d{10,11}$/.test(soDigitos(d.clienteTelefone))
      ? { telefone: "Telefone com DDD, ex.: (61) 99999-8888." }
      : {}),
  };
  const mostrar: ErrosCompromisso = tentou ? { ...erros, ...errosLocais } : {};
  for (const campo of ["titulo", "data", "hora", "telefone"] as const) if (tentou && !errosLocais[campo]) delete mostrar[campo];

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    setTentou(true);
    setErros({});
    if (Object.keys(errosLocais).length) return;
    iniciar(async () => {
      const r = await salvarCompromisso(id, { ...d, clienteTelefone: soDigitos(d.clienteTelefone) }, { remarcar: modo === "remarcar" });
      if (r.ok) router.push(`/painel/agenda/${r.id}`);
      else setErros(r.erros);
    });
  }

  const borda = (erro?: string) => (erro ? "border-red-400" : "border-slate-300");
  const titulos = { novo: "Novo compromisso", editar: "Editar compromisso", remarcar: "Remarcar compromisso" };

  return (
    <form onSubmit={salvar} noValidate className="space-y-4 pb-28">
      <div>
        <Link href={id ? `/painel/agenda/${id}` : "/painel/agenda"} className="text-sm font-medium text-blue-700 hover:underline">
          ← Voltar
        </Link>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">{titulos[modo]}</h1>
        {modo === "remarcar" && <p className="text-sm text-slate-600">Escolha a nova data e hora.</p>}
      </div>

      {/* O essencial primeiro */}
      <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Título *</span>
          <input
            value={d.titulo}
            onChange={(e) => mudar("titulo", e.target.value)}
            placeholder="Ex.: Instalar chuveiro"
            maxLength={200}
            autoFocus={modo === "novo"}
            className={`${inputBase} ${borda(mostrar.titulo)}`}
          />
          <Erro texto={mostrar.titulo} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">Data *</span>
            <CampoData
              value={d.data}
              onChange={(v) => mudar("data", v)}
              autoFocus={modo === "remarcar"}
              className={`${inputBase} ${borda(mostrar.data)}`}
            />
            <Erro texto={mostrar.data} />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">Hora *</span>
            <CampoHora value={d.hora} onChange={(v) => mudar("hora", v)} className={`${inputBase} ${borda(mostrar.hora)}`} />
            <Erro texto={mostrar.hora} />
          </label>
        </div>

        {avisosConflito.length > 0 && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900" role="status">
            {avisosConflito.map((a) => (
              <p key={a}>⚠️ {a}</p>
            ))}
            <p className="text-xs text-amber-800">Você pode salvar mesmo assim.</p>
          </div>
        )}

        <div>
          <span className="mb-1 block text-sm font-medium text-slate-700">Duração</span>
          <div className="flex flex-wrap gap-2">
            {DURACOES.map((x) => (
              <Chip
                key={x.minutos}
                ativo={d.duracaoMinutos === x.minutos}
                onClick={() => mudar("duracaoMinutos", d.duracaoMinutos === x.minutos ? null : x.minutos)}
              >
                {x.rotulo}
              </Chip>
            ))}
          </div>
          <Erro texto={mostrar.duracao} />
        </div>

        <div>
          <span className="mb-1 block text-sm font-medium text-slate-700">Tipo</span>
          <div className="flex flex-wrap gap-2">
            {TIPOS.map((t) => (
              <Chip key={t.valor} ativo={d.tipo === t.valor} onClick={() => mudar("tipo", t.valor)}>
                {t.icone} {t.rotulo}
              </Chip>
            ))}
          </div>
        </div>
      </section>

      {/* Cliente e local */}
      <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6">
        <h2 className="font-semibold text-slate-900">Cliente e local</h2>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Nome do cliente</span>
          <input value={d.clienteNome} onChange={(e) => mudar("clienteNome", e.target.value)} maxLength={200} className={`${inputBase} border-slate-300`} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Telefone / WhatsApp</span>
          <input
            type="tel"
            inputMode="tel"
            value={d.clienteTelefone}
            onChange={(e) => mudar("clienteTelefone", mascararTelefone(e.target.value))}
            placeholder="(61) 99999-8888"
            className={`${inputBase} ${borda(mostrar.telefone)}`}
          />
          <Erro texto={mostrar.telefone} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Endereço</span>
          <input
            value={d.endereco}
            onChange={(e) => mudar("endereco", e.target.value)}
            placeholder="Ex.: SQS 308 Bloco C Apto 101, Asa Sul, Brasília"
            maxLength={300}
            className={`${inputBase} border-slate-300`}
          />
        </label>
        {orcamentos.length > 0 && (
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">Orçamento ligado</span>
            <select
              value={d.orcamentoId ?? ""}
              onChange={(e) => mudar("orcamentoId", e.target.value || null)}
              className={`${inputBase} border-slate-300`}
            >
              <option value="">Nenhum</option>
              {orcamentos.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.rotulo}
                </option>
              ))}
            </select>
          </label>
        )}
      </section>

      {/* Lembrete e observações */}
      <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6">
        <div>
          <span className="mb-1 block text-sm font-medium text-slate-700">Lembrete</span>
          <div className="flex flex-wrap gap-2">
            {LEMBRETES.map((l) => (
              <Chip key={l.valor} ativo={d.lembrete === l.valor} onClick={() => mudar("lembrete", l.valor)}>
                {l.rotulo}
              </Chip>
            ))}
          </div>
        </div>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Observações</span>
          <textarea
            value={d.observacoes}
            onChange={(e) => mudar("observacoes", e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="Ex.: levar escada, portão azul, falar com o síndico"
            className={`${inputBase} border-slate-300`}
          />
        </label>
      </section>

      {mostrar.geral && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800">
          {mostrar.geral}
        </p>
      )}

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto max-w-3xl">
          <button
            type="submit"
            disabled={salvando}
            className="w-full rounded-lg bg-blue-700 px-4 py-3 text-base font-semibold text-white transition hover:bg-blue-800 disabled:cursor-wait disabled:opacity-70"
          >
            {salvando ? "Salvando..." : modo === "remarcar" ? "Remarcar" : "Salvar compromisso"}
          </button>
        </div>
      </div>
    </form>
  );
}
