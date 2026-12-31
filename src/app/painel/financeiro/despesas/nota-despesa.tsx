"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CampoNumero, Interruptor, inputBase } from "@/components/controles";
import { chaveMaterial } from "@/lib/materiais/materiais";
import { TAMANHO_MAX_NOTA, TIPOS_NOTA, UNIDADES_NOTA, ehPdf, type ItemNota, type UnidadeNota } from "@/lib/financeiro/notas";
import { formatarDinheiro, lerDinheiro, lerQuantidade, subtotalCentavos } from "@/lib/orcamento/calculos";
import { linkNotaDespesa } from "../actions";

export type SugestaoMaterial = { nome: string; unidade: UnidadeNota };

// ---------- Foto: diminui antes de enviar (foto de celular tem 3 a 10 MB) ----------

const LADO_MAX = 2000; // pixels: ainda dá para ler a nota com folga

export async function prepararArquivoNota(f: File): Promise<File> {
  if (f.type === "application/pdf") {
    if (f.size > TAMANHO_MAX_NOTA) throw new Error("O PDF pode ter no máximo 5 MB.");
    return f;
  }
  try {
    const img = await createImageBitmap(f);
    const escala = Math.min(1, LADO_MAX / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * escala);
    canvas.height = Math.round(img.height * escala);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    img.close();
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.82));
    if (blob && blob.size <= TAMANHO_MAX_NOTA) return new File([blob], "nota.jpg", { type: "image/jpeg" });
  } catch {
    // Formato que o navegador não abre (ex.: HEIC fora do iPhone): tenta mandar como está.
  }
  if (!TIPOS_NOTA[f.type]) throw new Error("Este formato de foto não é aceito. Tire a foto de novo ou envie JPG, PNG ou PDF.");
  if (f.size > TAMANHO_MAX_NOTA) throw new Error("A nota pode ter no máximo 5 MB.");
  return f;
}

// ---------- Anexar / ver a nota ----------

export function AnexoNota({
  despesaId,
  arquivoAtual,
  novo,
  onNovo,
  remover,
  onRemover,
}: {
  despesaId: string | null;
  arquivoAtual: string | null;
  novo: File | null;
  onNovo: (f: File | null) => void;
  remover: boolean;
  onRemover: (v: boolean) => void;
}) {
  const camera = useRef<HTMLInputElement>(null);
  const galeria = useRef<HTMLInputElement>(null);
  const [erro, setErro] = useState("");
  const [abrindo, setAbrindo] = useState(false);

  // Prévia da foto escolhida (endereço local, liberado quando a foto muda).
  const previa = useMemo(() => (novo && novo.type !== "application/pdf" ? URL.createObjectURL(novo) : null), [novo]);
  useEffect(() => () => {
    if (previa) URL.revokeObjectURL(previa);
  }, [previa]);

  function escolher(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!f.type.startsWith("image/") && f.type !== "application/pdf") return setErro("Envie uma foto ou um PDF.");
    setErro("");
    onNovo(f);
    onRemover(false);
  }

  async function ver() {
    if (!despesaId) return;
    // Abre a aba já no clique (o celular bloqueia aba aberta depois de esperar o servidor).
    const aba = window.open("", "_blank");
    setAbrindo(true);
    const r = await linkNotaDespesa(despesaId);
    setAbrindo(false);
    if (r.ok) {
      if (aba) aba.location.href = r.url;
      else window.location.href = r.url;
    } else {
      aba?.close();
      setErro(r.mensagem);
    }
  }

  const temAtual = !!arquivoAtual && !remover && !novo;
  const botao = "flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50";

  return (
    <div className="space-y-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3">
      <p className="text-sm font-medium text-slate-700">🧾 Nota fiscal ou comprovante (opcional)</p>

      {temAtual && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={ver} disabled={abrindo} className={`${botao} border-blue-300 text-blue-800`}>
            {abrindo ? "Abrindo..." : `Ver ${ehPdf(arquivoAtual!) ? "PDF" : "foto"} da nota ↗`}
          </button>
          <button type="button" onClick={() => galeria.current?.click()} className={botao}>
            Trocar
          </button>
          <button type="button" onClick={() => onRemover(true)} className="min-h-12 rounded-lg px-3 text-sm font-medium text-red-700 hover:bg-red-50">
            Remover
          </button>
        </div>
      )}

      {novo && (
        <div className="flex items-center gap-3 rounded-lg bg-white p-2 ring-1 ring-slate-200">
          {previa ? (
            // eslint-disable-next-line @next/next/no-img-element -- prévia local (blob:), não passa pelo otimizador
            <img src={previa} alt="Prévia da nota" className="h-16 w-16 rounded object-cover" />
          ) : (
            <span className="flex h-16 w-16 items-center justify-center rounded bg-slate-100 text-2xl" aria-hidden>
              📄
            </span>
          )}
          <span className="min-w-0 flex-1 text-sm text-slate-700">
            <span className="block truncate font-medium">{novo.type === "application/pdf" ? novo.name : "Foto da nota"}</span>
            <span className="block text-xs text-slate-600">Vai ser enviada quando você salvar.</span>
          </span>
          <button type="button" onClick={() => onNovo(null)} className="min-h-11 rounded-lg px-3 text-sm font-medium text-red-700 hover:bg-red-50">
            Tirar
          </button>
        </div>
      )}

      {remover && !novo && (
        <p className="flex items-center justify-between gap-2 text-sm text-slate-700">
          A nota vai ser removida quando você salvar.
          <button type="button" onClick={() => onRemover(false)} className="min-h-11 px-2 font-medium text-blue-700">
            Desfazer
          </button>
        </p>
      )}

      {!temAtual && !novo && (
        <div className="flex gap-2">
          <button type="button" onClick={() => camera.current?.click()} className={botao}>
            📷 Tirar foto
          </button>
          <button type="button" onClick={() => galeria.current?.click()} className={botao}>
            📎 Escolher arquivo
          </button>
        </div>
      )}

      <input ref={camera} type="file" accept="image/*" capture="environment" onChange={escolher} className="hidden" />
      <input ref={galeria} type="file" accept="image/*,application/pdf" onChange={escolher} className="hidden" />
      {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
      <p className="text-xs text-slate-600">Fica numa pasta privada: só você vê.</p>
    </div>
  );
}

// ---------- Itens da nota ----------

export type LinhaItem = { id: number; nome: string; quantidade: string; unidade: UnidadeNota; preco: string };

export const linhaDeItem = (i: ItemNota, id: number): LinhaItem => ({
  id,
  nome: i.nome,
  quantidade: (i.quantidadeMil / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 3, useGrouping: false }),
  unidade: i.unidade,
  preco: (i.valorUnitarioCentavos / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, useGrouping: false }),
});

const vazia = (l: LinhaItem) => !l.nome.trim() && !l.quantidade.trim() && !l.preco.trim();

// Lê as linhas da tela. Linha toda vazia é ignorada.
export function lerItens(linhas: LinhaItem[]): { ok: true; itens: ItemNota[] } | { ok: false; erro: string } {
  const itens: ItemNota[] = [];
  for (const [n, l] of linhas.entries()) {
    if (vazia(l)) continue;
    const pos = `Item ${n + 1}`;
    if (!l.nome.trim()) return { ok: false, erro: `${pos}: informe o material.` };
    const q = lerQuantidade(l.quantidade);
    if (!q.ok) return { ok: false, erro: `${pos}: ${q.erro}` };
    const p = lerDinheiro(l.preco);
    if (!p.ok) return { ok: false, erro: `${pos}: ${p.erro}` };
    if (p.valor === null) return { ok: false, erro: `${pos}: informe o preço de cada ${l.unidade === "metro" ? "metro" : l.unidade}.` };
    itens.push({ nome: l.nome.trim().slice(0, 200), unidade: l.unidade, quantidadeMil: q.valor, valorUnitarioCentavos: p.valor });
  }
  return { ok: true, itens };
}

function subtotalLinha(l: LinhaItem) {
  const q = lerQuantidade(l.quantidade);
  const p = lerDinheiro(l.preco);
  return q.ok && p.ok && p.valor !== null ? subtotalCentavos(q.valor, p.valor) : null;
}

export function ItensNota({
  linhas,
  onMudar,
  sugestoes,
  valorDespesa,
  onUsarSoma,
  atualizarPrecos,
  onAtualizarPrecos,
}: {
  linhas: LinhaItem[];
  onMudar: (l: LinhaItem[]) => void;
  sugestoes: SugestaoMaterial[];
  valorDespesa: number | null;
  onUsarSoma: (centavos: number) => void;
  atualizarPrecos: boolean;
  onAtualizarPrecos: (v: boolean) => void;
}) {
  const [aberto, setAberto] = useState(linhas.length > 0);
  const porChave = new Map(sugestoes.map((s) => [chaveMaterial(s.nome), s]));
  const soma = linhas.reduce((s, l) => s + (subtotalLinha(l) ?? 0), 0);
  const proximoId = () => Math.max(0, ...linhas.map((l) => l.id)) + 1;

  function mudar(id: number, campo: Partial<LinhaItem>) {
    onMudar(
      linhas.map((l) => {
        if (l.id !== id) return l;
        const nova = { ...l, ...campo };
        // Material conhecido: já acerta a unidade (fio = metro, fita = rolo...).
        if (campo.nome !== undefined) {
          const s = porChave.get(chaveMaterial(campo.nome));
          if (s) nova.unidade = s.unidade;
        }
        return nova;
      }),
    );
  }

  const adicionar = () => onMudar([...linhas, { id: proximoId(), nome: "", quantidade: "", unidade: "unidade", preco: "" }]);

  if (!aberto) {
    return (
      <button
        type="button"
        onClick={() => {
          setAberto(true);
          if (!linhas.length) adicionar();
        }}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-blue-300 bg-blue-50 text-sm font-semibold text-blue-800 hover:bg-blue-100"
      >
        📝 Anotar os materiais da nota (opcional)
      </button>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 p-3">
      <div>
        <p className="text-sm font-medium text-slate-700">📝 Materiais da nota</p>
        <p className="text-xs text-slate-600">O preço é o de <strong>cada</strong> unidade, metro ou rolo.</p>
      </div>

      <datalist id="materiais-conhecidos">
        {sugestoes.map((s) => (
          <option key={s.nome} value={s.nome} />
        ))}
      </datalist>

      <ul className="space-y-3">
        {linhas.map((l, n) => {
          const sub = subtotalLinha(l);
          return (
            <li key={l.id} className="space-y-2 rounded-lg bg-slate-50 p-2 ring-1 ring-slate-200">
              <div className="flex gap-2">
                <input
                  aria-label={`Material do item ${n + 1}`}
                  value={l.nome}
                  onChange={(e) => mudar(l.id, { nome: e.target.value })}
                  list="materiais-conhecidos"
                  maxLength={200}
                  placeholder="Ex.: Fio flexível 2,5 mm"
                  className={`${inputBase} border-slate-300`}
                />
                <button
                  type="button"
                  aria-label={`Tirar o item ${n + 1}`}
                  onClick={() => onMudar(linhas.filter((x) => x.id !== l.id))}
                  className="min-h-11 shrink-0 rounded-lg px-3 text-lg text-slate-500 hover:bg-red-50 hover:text-red-700"
                >
                  ✕
                </button>
              </div>
              {/* Quantidade e unidade numa linha; o preço embaixo, com a largura toda (cabe em qualquer celular). */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="mb-1 block text-xs font-medium text-slate-600">Quantidade</span>
                  <CampoNumero rotulo={`Quantidade do item ${n + 1}`} valor={l.quantidade} onMudar={(v) => mudar(l.id, { quantidade: v })} placeholder="Ex.: 3" />
                </div>
                <div>
                  <span className="mb-1 block text-xs font-medium text-slate-600">Unidade</span>
                  <select
                    aria-label={`Unidade do item ${n + 1}`}
                    value={l.unidade}
                    onChange={(e) => mudar(l.id, { unidade: e.target.value as UnidadeNota })}
                    className={`${inputBase} border-slate-300`}
                  >
                    {UNIDADES_NOTA.map((u) => (
                      <option key={u.valor} value={u.valor}>
                        {u.rotulo}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <span className="mb-1 block text-xs font-medium text-slate-600">
                  Preço de cada {l.unidade === "metro" ? "metro" : l.unidade === "unidade" ? "unidade" : l.unidade}
                </span>
                <CampoNumero rotulo={`Preço de cada do item ${n + 1}`} prefixo="R$" valor={l.preco} onMudar={(v) => mudar(l.id, { preco: v })} />
              </div>
              {sub !== null && <p className="text-right text-xs text-slate-600">Total do item: {formatarDinheiro(sub)}</p>}
            </li>
          );
        })}
      </ul>

      <button type="button" onClick={adicionar} className="min-h-11 w-full rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-800 hover:bg-slate-50">
        + Mais um material
      </button>

      {soma > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-100 px-3 py-2 text-sm">
          <span>
            Soma dos materiais: <strong>{formatarDinheiro(soma)}</strong>
          </span>
          {valorDespesa !== soma && (
            <button type="button" onClick={() => onUsarSoma(soma)} className="min-h-11 rounded-lg px-2 font-semibold text-blue-700 hover:bg-blue-50">
              Usar como valor da despesa
            </button>
          )}
        </div>
      )}

      <Interruptor
        ligado={atualizarPrecos}
        onMudar={onAtualizarPrecos}
        dica="O preço que você pagou passa a aparecer nos seus orçamentos. Desligue se você cobra mais caro do cliente."
      >
        Atualizar meus preços de material
      </Interruptor>
    </div>
  );
}
