// =====================================================================
// Materiais sugeridos por serviço — ARQUIVO DE DADOS (pode editar à vontade).
//
// Cada bloco é um serviço do catálogo:
//   chaveCatalogo: o identificador fixo do serviço no catálogo (coluna "chave" do
//                  004_catalogo_seed.sql). É ele que liga a lista ao serviço; o nome
//                  em "servico" é só para você se achar aqui.
//   materiais:     a lista de sugestões. Para cada material:
//     nome        texto que vai para o orçamento
//     quantidade  número (ex.: 3) ou texto (ex.: "conforme distância"); texto vira dica
//     unidade     "un", "metro", "rolo", "cartela" ou "—"
//     observacao  dica curta em cinza (opcional). Se disser "fornecido/comprado pelo
//                 cliente", aparece a etiqueta "Geralmente do cliente".
//     porMetro    true = a quantidade é POR METRO do serviço (fita LED, eletroduto...):
//                 multiplica pela metragem do serviço no orçamento.
// Serviço sem material: deixe "materiais: []" e use "semMaterial" para o texto.
// =====================================================================

export type MaterialSugerido = {
  nome: string;
  quantidade: number | string;
  unidade: "un" | "metro" | "rolo" | "cartela" | "—";
  observacao?: string;
  porMetro?: boolean;
};

export type ServicoComMateriais = {
  servico: string;
  chaveCatalogo: string;
  categoria: "Instalação" | "Manutenção" | "Reparo" | "Serviço";
  materiais: MaterialSugerido[];
  semMaterial?: string;
};

const fita = { nome: "Fita isolante", quantidade: 1, unidade: "rolo", observacao: "Consumível" } as const;
const wago = (quantidade: number | string, observacao?: string): MaterialSugerido => ({
  nome: "Conector de emenda (tipo Wago)",
  quantidade,
  unidade: "un",
  ...(observacao ? { observacao } : {}),
});

export const MATERIAIS_SUGERIDOS: ServicoComMateriais[] = [
  // ---------------------------- INSTALAÇÃO ----------------------------
  {
    servico: "Troca de Tomada",
    chaveCatalogo: "troca-de-tomada",
    categoria: "Instalação",
    materiais: [
      { nome: "Tomada 2P+T 10A ou 20A (módulo)", quantidade: 1, unidade: "un", observacao: "10A para uso geral; 20A para aparelhos de maior potência" },
      { nome: "Placa/espelho 4x2", quantidade: 1, unidade: "un", observacao: "Só se a antiga estiver danificada ou for de outro modelo" },
      { nome: "Conector de emenda de alavanca (tipo Wago)", quantidade: 3, unidade: "un", observacao: "Opcional; substitui emenda com fita" },
      fita,
    ],
  },
  {
    servico: "Troca/instalação de Lâmpada",
    chaveCatalogo: "troca-instalacao-de-lampada",
    categoria: "Instalação",
    materiais: [
      { nome: "Lâmpada LED (bulbo E27)", quantidade: 1, unidade: "un", observacao: "Potência e cor conforme o ambiente" },
      { nome: "Soquete E27", quantidade: 1, unidade: "un", observacao: "Só se o antigo estiver ressecado ou queimado" },
    ],
  },
  {
    servico: "Instalação de Luminária",
    chaveCatalogo: "instalacao-de-luminaria",
    categoria: "Instalação",
    materiais: [
      { nome: "Luminária (plafon, arandela ou painel LED)", quantidade: 1, unidade: "un", observacao: "Geralmente fornecida pelo cliente" },
      { nome: "Lâmpada ou módulo LED", quantidade: 1, unidade: "un", observacao: "Se não vier com a luminária" },
      { nome: "Bucha e parafuso 6 mm", quantidade: 4, unidade: "un", observacao: "Fixação no teto ou parede" },
      wago(3),
      fita,
    ],
  },
  {
    servico: "Instalação de Lustre",
    chaveCatalogo: "instalacao-de-lustre",
    categoria: "Instalação",
    materiais: [
      { nome: "Lustre", quantidade: 1, unidade: "un", observacao: "Geralmente fornecido pelo cliente" },
      { nome: "Lâmpadas", quantidade: "conforme modelo", unidade: "un", observacao: "Uma por ponto de luz do lustre" },
      { nome: "Gancho/suporte de teto reforçado", quantidade: 1, unidade: "un", observacao: "Obrigatório para peças pesadas" },
      { nome: "Bucha e parafuso 8 mm", quantidade: 4, unidade: "un" },
      wago(3),
      fita,
    ],
  },
  {
    servico: "Instalação de fita LED (por metro)",
    chaveCatalogo: "instalacao-de-fita-led",
    categoria: "Instalação",
    materiais: [
      { nome: "Fita LED 12V ou 24V", quantidade: 1, unidade: "metro", observacao: "Por metro instalado", porMetro: true },
      { nome: "Fonte/driver 12V ou 24V", quantidade: 1, unidade: "un", observacao: "Dimensionar pela potência total da fita + 20% de folga" },
      { nome: "Perfil de alumínio com difusor", quantidade: 1, unidade: "metro", observacao: "Opcional; melhora acabamento e dissipação", porMetro: true },
      { nome: "Conectores para fita LED", quantidade: 2, unidade: "un", observacao: "Por trecho/emenda" },
      { nome: "Fio paralelo 2x0,75 mm²", quantidade: "conforme distância", unidade: "metro", observacao: "Da fonte até a fita" },
      { nome: "Fita dupla face ou clipes de fixação", quantidade: 1, unidade: "metro", observacao: "Se não usar perfil", porMetro: true },
    ],
  },
  {
    servico: "Instalação de Chuveiro",
    chaveCatalogo: "instalacao-de-chuveiro",
    categoria: "Instalação",
    materiais: [
      { nome: "Chuveiro elétrico", quantidade: 1, unidade: "un", observacao: "Geralmente comprado pelo cliente; conferir tensão (127V/220V)" },
      { nome: "Disjuntor 32A ou 40A", quantidade: 1, unidade: "un", observacao: "Conforme potência do chuveiro e bitola do cabo" },
      { nome: "Cabo 6 mm² ou 10 mm²", quantidade: "conforme distância", unidade: "metro", observacao: "Só se o circuito existente for subdimensionado" },
      { nome: "Conector de porcelana ou de alavanca para 6 mm²", quantidade: 3, unidade: "un", observacao: "Evitar emenda só com fita (aquece)" },
      fita,
    ],
  },
  {
    servico: "Instalação de Ventilador de Teto",
    chaveCatalogo: "instalacao-de-ventilador-de-teto",
    categoria: "Instalação",
    materiais: [
      { nome: "Ventilador de teto", quantidade: 1, unidade: "un", observacao: "Geralmente fornecido pelo cliente" },
      { nome: "Controle de parede (ventilador + luz)", quantidade: 1, unidade: "un", observacao: "Muitos modelos já vêm com o controle" },
      { nome: "Gancho/suporte de teto", quantidade: 1, unidade: "un" },
      { nome: "Bucha e parafuso 8 mm", quantidade: 2, unidade: "un" },
      { nome: "Cabo 1,5 mm²", quantidade: "conforme distância", unidade: "metro", observacao: "Se precisar passar retornos novos até o controle" },
      wago(4),
      fita,
    ],
  },
  {
    servico: "Instalação de Interruptor",
    chaveCatalogo: "instalacao-de-interruptor-simples",
    categoria: "Instalação",
    materiais: [
      { nome: "Interruptor simples (módulo)", quantidade: 1, unidade: "un" },
      { nome: "Placa/espelho 4x2", quantidade: 1, unidade: "un" },
      wago(2, "Opcional"),
    ],
  },
  {
    servico: "Instalação de Interruptor duplo/triplo",
    chaveCatalogo: "instalacao-de-interruptor-duplo-triplo",
    categoria: "Instalação",
    materiais: [
      { nome: "Interruptor duplo ou triplo (módulos)", quantidade: 1, unidade: "un" },
      { nome: "Placa/espelho 4x2 (2 ou 3 posições)", quantidade: 1, unidade: "un" },
      { nome: "Cabo 1,5 mm²", quantidade: "conforme distância", unidade: "metro", observacao: "Um retorno por ponto de luz, se ainda não existir" },
      wago(3),
    ],
  },
  {
    servico: "Ponto para Ar Condicionado",
    chaveCatalogo: "ponto-para-ar-condicionado",
    categoria: "Instalação",
    materiais: [
      { nome: "Disjuntor bipolar (16A a 25A)", quantidade: 1, unidade: "un", observacao: "Dimensionar pela potência do aparelho" },
      { nome: "Cabo 2,5 mm² ou 4 mm²", quantidade: "3 × distância", unidade: "metro", observacao: "Dois condutores de alimentação + terra" },
      { nome: "Eletroduto corrugado 20 mm ou canaleta", quantidade: "conforme percurso", unidade: "metro", observacao: "Embutido ou aparente" },
      { nome: "Tomada 20A 2P+T ou conector de saída de fio", quantidade: 1, unidade: "un", observacao: "Conforme o modelo do aparelho" },
      { nome: "Caixa 4x2 + placa", quantidade: 1, unidade: "un" },
      { nome: "Abraçadeiras, buchas e parafusos", quantidade: 10, unidade: "un", observacao: "Fixação do eletroduto/canaleta" },
    ],
  },
  {
    servico: "Instalação de Aterramento",
    chaveCatalogo: "instalacao-de-aterramento",
    categoria: "Instalação",
    materiais: [
      { nome: 'Haste de aterramento cobreada 5/8" × 2,4 m', quantidade: 1, unidade: "un", observacao: "Pode precisar de mais hastes conforme a medição" },
      { nome: "Conector/grampo para haste", quantidade: 1, unidade: "un", observacao: "Um por haste" },
      { nome: "Cabo de cobre nu ou verde 6 mm² a 10 mm²", quantidade: "conforme distância", unidade: "metro", observacao: "Da haste até o barramento do quadro" },
      { nome: "Caixa de inspeção de aterramento", quantidade: 1, unidade: "un" },
      { nome: "Barramento de terra", quantidade: 1, unidade: "un", observacao: "Se o quadro não tiver" },
      { nome: "DPS (dispositivo de proteção contra surtos)", quantidade: 1, unidade: "un", observacao: "Opcional; costuma ser vendido junto" },
    ],
  },
  {
    servico: "Instalação de Campainha",
    chaveCatalogo: "instalacao-de-campainha",
    categoria: "Instalação",
    materiais: [
      { nome: "Campainha (com ou sem fio)", quantidade: 1, unidade: "un" },
      { nome: "Botão/pulsador de campainha", quantidade: 1, unidade: "un", observacao: "Modelos sem fio já vêm com o botão" },
      { nome: "Cabo 1,0 ou 1,5 mm²", quantidade: "conforme distância", unidade: "metro", observacao: "Só para campainha com fio" },
      { nome: "Caixa 4x2 + placa", quantidade: 1, unidade: "un" },
      { nome: "Bucha e parafuso", quantidade: 2, unidade: "un" },
    ],
  },
  {
    servico: "Instalação de Ponto de Energia",
    chaveCatalogo: "instalacao-de-ponto-de-energia-tomada-nova",
    categoria: "Instalação",
    materiais: [
      { nome: "Tomada 2P+T 10A ou 20A", quantidade: 1, unidade: "un" },
      { nome: "Caixa 4x2 (embutir ou sobrepor)", quantidade: 1, unidade: "un" },
      { nome: "Placa/espelho 4x2", quantidade: 1, unidade: "un" },
      { nome: "Cabo 2,5 mm²", quantidade: "3 × distância", unidade: "metro", observacao: "Fase, neutro e terra" },
      { nome: "Eletroduto corrugado ou canaleta", quantidade: "conforme percurso", unidade: "metro" },
      wago(3),
    ],
  },
  {
    servico: "Instalação de Sensor de Presença",
    chaveCatalogo: "instalacao-de-sensor-de-presenca",
    categoria: "Instalação",
    materiais: [
      { nome: "Sensor de presença (teto ou parede)", quantidade: 1, unidade: "un" },
      { nome: "Caixa/suporte de sobrepor", quantidade: 1, unidade: "un", observacao: "Se não houver caixa no local" },
      wago(3),
      { nome: "Bucha e parafuso", quantidade: 2, unidade: "un" },
    ],
  },

  // ---------------------------- MANUTENÇÃO ----------------------------
  {
    servico: "Troca de Disjuntor",
    chaveCatalogo: "troca-de-disjuntor",
    categoria: "Manutenção",
    materiais: [
      { nome: "Disjuntor DIN (mesma corrente e nº de polos)", quantidade: 1, unidade: "un", observacao: "Conferir se a corrente é compatível com o cabo" },
      { nome: "Terminal tubular (ponteira)", quantidade: 2, unidade: "un", observacao: "Opcional; melhora o contato do cabo flexível" },
    ],
  },
  {
    servico: "Manutenção de iluminação",
    chaveCatalogo: "manutencao-de-iluminacao",
    categoria: "Manutenção",
    materiais: [
      { nome: "Lâmpadas LED", quantidade: "conforme necessidade", unidade: "un" },
      { nome: "Soquetes", quantidade: "conforme necessidade", unidade: "un" },
      { nome: "Drivers/reatores", quantidade: "conforme necessidade", unidade: "un" },
      wago(5),
      fita,
    ],
  },
  {
    servico: "Manutenção de Aterramento",
    chaveCatalogo: "manutencao-de-aterramento",
    categoria: "Manutenção",
    materiais: [
      { nome: "Conector/grampo para haste", quantidade: 1, unidade: "un", observacao: "Se estiver oxidado" },
      { nome: "Cabo de terra 6 mm² a 10 mm²", quantidade: "conforme trecho", unidade: "metro", observacao: "Substituir trechos danificados" },
      { nome: "Haste de aterramento adicional", quantidade: 1, unidade: "un", observacao: "Opcional; se a resistência medida estiver alta" },
    ],
  },
  {
    servico: "Revisão de Quadro de Energia",
    chaveCatalogo: "revisao-de-quadro-de-energia",
    categoria: "Manutenção",
    materiais: [
      { nome: "Disjuntores de reposição", quantidade: "conforme necessidade", unidade: "un" },
      { nome: "Terminais tubulares (ponteiras)", quantidade: 10, unidade: "un" },
      { nome: "Barramento de neutro/terra", quantidade: 1, unidade: "un", observacao: "Se faltar ou estiver danificado" },
      { nome: "Etiquetas de identificação", quantidade: 1, unidade: "cartela" },
      { nome: "Abraçadeiras de nylon", quantidade: 10, unidade: "un", observacao: "Organização dos cabos" },
      { nome: "DPS", quantidade: 1, unidade: "un", observacao: "Opcional; recomendar se o quadro não tiver" },
    ],
  },
  {
    servico: "Manutenção Elétrica Residencial",
    chaveCatalogo: "manutencao-eletrica-residencial",
    categoria: "Manutenção",
    materiais: [
      { nome: "Tomadas e interruptores de reposição", quantidade: "conforme necessidade", unidade: "un" },
      { nome: "Lâmpadas LED", quantidade: "conforme necessidade", unidade: "un" },
      { nome: "Disjuntores", quantidade: "conforme necessidade", unidade: "un" },
      wago(10),
      fita,
    ],
  },

  // ------------------------------ REPARO ------------------------------
  {
    servico: "Reparo de Curto-Circuito",
    chaveCatalogo: "reparo-de-curto-circuito",
    categoria: "Reparo",
    materiais: [
      { nome: "Cabo (mesma bitola do circuito)", quantidade: "conforme trecho", unidade: "metro", observacao: "Trecho danificado" },
      wago(4),
      { nome: "Tomada ou interruptor", quantidade: 1, unidade: "un", observacao: "Se o curto estiver no dispositivo" },
      { nome: "Disjuntor", quantidade: 1, unidade: "un", observacao: "Se estiver danificado" },
      fita,
    ],
  },
  {
    servico: "Troca de Fiação (por metro)",
    chaveCatalogo: "troca-de-fiacao",
    categoria: "Reparo",
    materiais: [
      { nome: "Cabo flexível 1,5 mm² (iluminação) ou 2,5 mm² (tomadas)", quantidade: "metros × nº de condutores", unidade: "metro", observacao: "Bitola conforme o circuito" },
      wago("conforme pontos"),
      fita,
    ],
  },
  {
    servico: "Reparo de Ventilador de Teto",
    chaveCatalogo: "reparo-de-ventilador-de-teto",
    categoria: "Reparo",
    materiais: [
      { nome: "Capacitor do ventilador", quantidade: 1, unidade: "un", observacao: "Causa mais comum de ventilador que não gira ou gira fraco" },
      { nome: "Chave/controle de velocidade", quantidade: 1, unidade: "un", observacao: "Se o defeito estiver no controle" },
      wago(3),
      fita,
    ],
  },
  {
    servico: "Reparo de Luminária",
    chaveCatalogo: "reparo-de-luminaria",
    categoria: "Reparo",
    materiais: [
      { nome: "Soquete", quantidade: 1, unidade: "un" },
      { nome: "Driver ou reator", quantidade: 1, unidade: "un", observacao: "Comum em painéis e luminárias LED" },
      { nome: "Lâmpada ou módulo LED", quantidade: 1, unidade: "un" },
      wago(2),
    ],
  },

  // ------------------------------ SERVIÇO ------------------------------
  {
    servico: "Visita Técnica",
    chaveCatalogo: "visita-tecnica",
    categoria: "Serviço",
    materiais: [],
    semMaterial: "Só avaliação e orçamento",
  },
  {
    servico: "Atendimento Emergencial",
    chaveCatalogo: "atendimento-emergencial",
    categoria: "Serviço",
    materiais: [
      {
        nome: "Kit básico: disjuntores, conectores, fita isolante, cabo 2,5 mm²",
        quantidade: "conforme problema",
        unidade: "—",
        observacao: "Material cobrado à parte conforme o defeito encontrado",
      },
    ],
  },
  {
    servico: "Instalação de Eletroduto (por metro)",
    chaveCatalogo: "instalacao-de-eletroduto",
    categoria: "Serviço",
    materiais: [
      { nome: "Eletroduto corrugado 20 mm ou canaleta", quantidade: 1, unidade: "metro", observacao: "Por metro instalado", porMetro: true },
      { nome: "Abraçadeiras tipo D", quantidade: 2, unidade: "un", observacao: "2 por metro", porMetro: true },
      { nome: "Bucha e parafuso", quantidade: 2, unidade: "un", observacao: "2 por metro", porMetro: true },
      { nome: "Curvas e luvas", quantidade: "conforme percurso", unidade: "un" },
      { nome: "Caixa de passagem", quantidade: "conforme percurso", unidade: "un" },
    ],
  },
  {
    servico: "Identificação de Circuitos",
    chaveCatalogo: "identificacao-de-circuitos",
    categoria: "Serviço",
    materiais: [
      { nome: "Etiquetas de identificação", quantidade: 1, unidade: "cartela", observacao: "Ou etiquetadora" },
      { nome: "Abraçadeiras de nylon", quantidade: 10, unidade: "un" },
    ],
  },
];
