"use client";

// Campo de hora sempre em 24h (14:00), qualquer que seja o idioma do navegador.
// O campo de hora padrão segue o idioma do Chrome (em inglês vira 2:00 PM).
// O botão 🕐 abre uma lista de horários de 30 em 30 minutos.
import { useState } from "react";

const HORARIOS = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);

const valida = (h: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(h);

// Digita só números; os dois-pontos entram sozinhos. "9:30" vira "09:30".
function mascarar(texto: string) {
  const t = /^\d:/.test(texto) ? `0${texto}` : texto;
  const n = t.replace(/\D/g, "").slice(0, 4);
  return n.length <= 2 ? n : `${n.slice(0, 2)}:${n.slice(2)}`;
}

export function CampoHora({
  value,
  onChange,
  className = "",
}: {
  value: string; // HH:MM ou ""
  onChange: (hora: string) => void; // "" enquanto a hora estiver incompleta
  className?: string;
}) {
  const [texto, setTexto] = useState(value);
  const [ultimo, setUltimo] = useState(value);

  // Hora mudou por fora (ex.: escolhida na lista): atualiza o texto.
  if (value !== ultimo) {
    setUltimo(value);
    setTexto(value);
  }

  function digitar(v: string) {
    const t = mascarar(v);
    const hora = valida(t) ? t : "";
    setTexto(t);
    setUltimo(hora);
    onChange(hora);
  }

  return (
    <div className="relative">
      <input
        type="text"
        inputMode="numeric"
        placeholder="00:00"
        value={texto}
        onChange={(e) => digitar(e.target.value)}
        maxLength={5}
        className={`${className} pr-11`}
      />
      {/* Lista de horários: invisível por cima do botão 🕐, abre ao tocar. */}
      <span className="pointer-events-none absolute inset-y-0 right-0 flex w-11 items-center justify-center text-lg" aria-hidden>
        🕐
      </span>
      <select
        aria-label="Escolher horário"
        value={HORARIOS.includes(value) ? value : ""}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        className="absolute inset-y-0 right-0 w-11 cursor-pointer opacity-0"
      >
        <option value="">Escolha</option>
        {HORARIOS.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
    </div>
  );
}
