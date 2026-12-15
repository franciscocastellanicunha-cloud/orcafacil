"use client";

// Campo de data sempre no formato brasileiro (dd/mm/aaaa), qualquer que seja o idioma
// do navegador. O campo de data padrão segue o idioma do Chrome (em inglês vira mm/dd).
// O botão 📅 abre o calendário do próprio aparelho.
import { useRef, useState } from "react";

// "2026-12-17" -> "17/12/2026"
function paraBR(iso: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

// "17/12/2026" -> "2026-12-17" ("" se incompleta ou inexistente, ex.: 31/02)
function paraISO(br: string) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(br);
  if (!m) return "";
  const [, d, mes, a] = m;
  const data = new Date(Date.UTC(Number(a), Number(mes) - 1, Number(d)));
  const ok = data.getUTCFullYear() === Number(a) && data.getUTCMonth() === Number(mes) - 1 && data.getUTCDate() === Number(d);
  return ok && Number(a) >= 2000 ? `${a}-${mes}-${d}` : "";
}

// Digita só números; as barras entram sozinhas.
function mascarar(texto: string) {
  const n = texto.replace(/\D/g, "").slice(0, 8);
  if (n.length <= 2) return n;
  if (n.length <= 4) return `${n.slice(0, 2)}/${n.slice(2)}`;
  return `${n.slice(0, 2)}/${n.slice(2, 4)}/${n.slice(4)}`;
}

export function CampoData({
  value,
  onChange,
  className = "",
  autoFocus,
}: {
  value: string; // aaaa-mm-dd ou ""
  onChange: (iso: string) => void; // "" enquanto a data estiver incompleta
  className?: string;
  autoFocus?: boolean;
}) {
  const [texto, setTexto] = useState(paraBR(value));
  const [ultimo, setUltimo] = useState(value);
  const calendario = useRef<HTMLInputElement>(null);

  // Data mudou por fora (ex.: escolhida no calendário): atualiza o texto.
  if (value !== ultimo) {
    setUltimo(value);
    setTexto(paraBR(value));
  }

  function digitar(v: string) {
    const t = mascarar(v);
    const iso = paraISO(t);
    setTexto(t);
    setUltimo(iso);
    onChange(iso);
  }

  function abrirCalendario() {
    const el = calendario.current;
    if (!el) return;
    try {
      el.showPicker();
    } catch {
      el.focus();
    }
  }

  return (
    <div className="relative">
      <input
        type="text"
        inputMode="numeric"
        placeholder="dd/mm/aaaa"
        value={texto}
        onChange={(e) => digitar(e.target.value)}
        autoFocus={autoFocus}
        maxLength={10}
        className={`${className} pr-11`}
      />
      <button
        type="button"
        onClick={abrirCalendario}
        aria-label="Abrir calendário"
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-lg"
      >
        📅
      </button>
      {/* Calendário do aparelho, invisível: só abre pelo botão. */}
      <input
        ref={calendario}
        type="date"
        tabIndex={-1}
        aria-hidden
        value={value}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        className="pointer-events-none absolute bottom-0 right-0 h-px w-px opacity-0"
      />
    </div>
  );
}
