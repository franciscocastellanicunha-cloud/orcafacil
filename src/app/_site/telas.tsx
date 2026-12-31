// Telas do app desenhadas com as mesmas cores e peças do OrçaSempre.
// Todos os nomes, telefones e valores são INVENTADOS (exemplo). Nada vem do banco.

function Celular({ children, rotulo }: { children: React.ReactNode; rotulo: string }) {
  return (
    <figure
      role="img"
      aria-label={rotulo}
      className="mx-auto w-full max-w-[290px] rounded-[2.2rem] bg-slate-900 p-2.5 shadow-xl ring-1 ring-slate-800"
    >
      <div className="overflow-hidden rounded-[1.7rem] bg-slate-100">
        <div className="flex items-center justify-between bg-white px-4 pb-2 pt-3" aria-hidden>
          <span className="flex items-center gap-1.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-amber-400 text-xs">⚡</span>
            <span className="text-sm font-bold text-slate-900">
              Orça<span className="text-blue-700">Sempre</span>
            </span>
          </span>
          <span className="h-1.5 w-10 rounded-full bg-slate-200" />
        </div>
        <div className="h-[430px] space-y-2.5 overflow-hidden p-3 text-[13px] leading-snug" aria-hidden>
          {children}
        </div>
      </div>
    </figure>
  );
}

function Cartao({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-xl bg-white p-3 ring-1 ring-slate-200 ${className}`}>{children}</div>;
}

function Linha({ a, b, forte = false }: { a: string; b: string; forte?: boolean }) {
  return (
    <div className={`flex justify-between gap-2 ${forte ? "font-bold text-slate-900" : "text-slate-700"}`}>
      <span>{a}</span>
      <span className="shrink-0">{b}</span>
    </div>
  );
}

// Orçamento pronto, como o cliente recebe no PDF.
export function TelaOrcamento() {
  return (
    <Celular rotulo="Tela do app: orçamento pronto para enviar ao cliente, com valores de exemplo">
      <div className="rounded-lg bg-emerald-50 px-3 py-2 text-[12px] font-semibold text-emerald-800 ring-1 ring-emerald-200">
        ✓ Orçamento finalizado!
      </div>
      <Cartao className="space-y-2">
        <div className="flex items-start justify-between border-b border-slate-100 pb-2">
          <div>
            <p className="font-bold text-slate-900">Elétrica Exemplo</p>
            <p className="text-[11px] text-slate-500">(61) 90000-0000</p>
          </div>
          <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[11px] font-bold text-blue-800">ORÇAMENTO</span>
        </div>
        <p className="text-[12px] text-slate-600">
          Cliente: <strong className="text-slate-900">João (exemplo)</strong> · Asa Sul
        </p>
        <div className="space-y-1">
          <Linha a="2× Instalação de chuveiro" b="R$ 288,00" />
          <Linha a="4× Troca de tomada" b="R$ 240,00" />
          <Linha a="1× Disjuntor 40A" b="R$ 45,00" />
          <Linha a="3× Conector de alavanca" b="R$ 18,00" />
        </div>
        <div className="border-t border-slate-100 pt-2">
          <Linha a="Total" b="R$ 591,00" forte />
        </div>
        <p className="text-[11px] text-slate-500">Pagamento: 50% na entrada e 50% no fim.</p>
      </Cartao>
      <div className="rounded-lg bg-blue-700 py-2.5 text-center font-bold text-white">📄 Salvar PDF</div>
      <div className="rounded-lg bg-emerald-600 py-2.5 text-center font-bold text-white">💬 Enviar pelo WhatsApp</div>
    </Celular>
  );
}

// Montagem: serviço com as três faixas de preço e materiais sugeridos.
export function TelaMontar() {
  return (
    <Celular rotulo="Tela do app: escolha do serviço com três faixas de preço e materiais sugeridos, com valores de exemplo">
      <p className="text-base font-bold text-slate-900">Novo orçamento</p>
      <Cartao className="space-y-2">
        <p className="font-semibold text-slate-900">Instalação de chuveiro</p>
        <div className="grid grid-cols-3 gap-1 text-center text-[11px]">
          <span className="rounded-md bg-slate-100 py-1.5 text-slate-700">Simples<br />R$ 120</span>
          <span className="rounded-md bg-blue-700 py-1.5 font-bold text-white">Médio<br />R$ 144</span>
          <span className="rounded-md bg-slate-100 py-1.5 text-slate-700">Complexo<br />R$ 280</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-600">Quantidade</span>
          <span className="flex items-center gap-2 font-bold text-slate-900">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-100">−</span>2
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-100">+</span>
          </span>
        </div>
      </Cartao>
      <p className="pt-1 font-semibold text-slate-900">Materiais para este serviço</p>
      <Cartao className="space-y-2">
        {[
          ["Disjuntor 32A ou 40A", true],
          ["Conector de alavanca 6 mm²", true],
          ["Fita isolante", false],
        ].map(([nome, marcado]) => (
          <div key={String(nome)} className="flex items-center gap-2 text-slate-800">
            <span
              className={`flex h-5 w-5 items-center justify-center rounded border text-[11px] ${marcado ? "border-blue-700 bg-blue-700 text-white" : "border-slate-300 bg-white"}`}
            >
              {marcado ? "✓" : ""}
            </span>
            {nome}
          </div>
        ))}
        <p className="text-[11px] text-amber-800">Chuveiro: geralmente comprado pelo cliente</p>
      </Cartao>
    </Celular>
  );
}

// Financeiro: quem pagou, quem deve e quanto falta.
export function TelaFinanceiro() {
  const contas = [
    { nome: "Maria (exemplo)", obra: "Quadro de distribuição", falta: "R$ 400,00", rotulo: "Atrasado", cor: "bg-red-100 text-red-800" },
    { nome: "Pedro (exemplo)", obra: "Tomadas da cozinha", falta: "R$ 150,00", rotulo: "Vence sexta", cor: "bg-amber-100 text-amber-900" },
    { nome: "Ana (exemplo)", obra: "Ventilador de teto", falta: "R$ 0,00", rotulo: "Pago", cor: "bg-emerald-100 text-emerald-800" },
  ];
  return (
    <Celular rotulo="Tela do app: contas a receber, mostrando quem pagou, quem deve e quanto falta, com valores de exemplo">
      <p className="text-base font-bold text-slate-900">A receber</p>
      <div className="grid grid-cols-2 gap-2">
        <Cartao>
          <p className="text-[11px] text-slate-500">Falta receber</p>
          <p className="text-base font-bold text-slate-900">R$ 550,00</p>
        </Cartao>
        <Cartao>
          <p className="text-[11px] text-slate-500">Atrasado</p>
          <p className="text-base font-bold text-red-700">R$ 400,00</p>
        </Cartao>
      </div>
      {contas.map((c) => (
        <Cartao key={c.nome} className="space-y-1">
          <div className="flex items-center justify-between">
            <p className="font-semibold text-slate-900">{c.nome}</p>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${c.cor}`}>{c.rotulo}</span>
          </div>
          <p className="text-[12px] text-slate-600">{c.obra}</p>
          <p className="text-[12px] text-slate-700">
            Falta: <strong>{c.falta}</strong>
          </p>
        </Cartao>
      ))}
    </Celular>
  );
}

// Agenda: compromisso com ligar, WhatsApp e mapa.
export function TelaAgenda() {
  return (
    <Celular rotulo="Tela do app: agenda com compromisso do dia e botões de ligar, WhatsApp e mapa, com dados de exemplo">
      <p className="text-base font-bold text-slate-900">Agenda</p>
      <p className="text-[12px] font-semibold uppercase tracking-wide text-slate-500">Hoje</p>
      <Cartao className="space-y-2 border-l-4 border-l-blue-700">
        <p className="text-[12px] font-bold text-blue-800">14:00 · Visita técnica</p>
        <p className="font-semibold text-slate-900">João (exemplo)</p>
        <p className="text-[12px] text-slate-600">Asa Sul, Brasília</p>
        <div className="grid grid-cols-3 gap-1.5 text-center text-[11px] font-semibold">
          <span className="rounded-md bg-slate-100 py-2 text-slate-800">📞 Ligar</span>
          <span className="rounded-md bg-emerald-50 py-2 text-emerald-800">💬 WhatsApp</span>
          <span className="rounded-md bg-slate-100 py-2 text-slate-800">📍 Mapa</span>
        </div>
      </Cartao>
      <Cartao className="space-y-1">
        <p className="text-[12px] font-bold text-slate-700">16:30 · Instalação</p>
        <p className="font-semibold text-slate-900">Carla (exemplo)</p>
        <p className="text-[12px] text-slate-600">Águas Claras</p>
      </Cartao>
      <div className="rounded-lg bg-amber-50 px-3 py-2 text-[12px] text-amber-900 ring-1 ring-amber-200">
        🔔 Aviso no celular 1 hora antes
      </div>
    </Celular>
  );
}
