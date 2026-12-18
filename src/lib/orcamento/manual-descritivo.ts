// =====================================================================
// MANUAL DESCRITIVO DE SERVIÇOS — texto que vai no PDF quando a opção
// "Incluir manual descritivo" está ligada.
//
// PODE EDITAR À VONTADE: é texto que o cliente lê. Revise antes de usar,
// porque são afirmações técnicas feitas em seu nome.
// A ligação com o catálogo é pela "chave" do serviço (não mude as chaves).
// Serviços digitados à mão (fora do catálogo) recebem só o texto geral.
// =====================================================================

export const MANUAL_INTRODUCAO =
  "Os serviços deste orçamento serão executados por profissional qualificado, seguindo a NBR 5410 " +
  "(Instalações elétricas de baixa tensão) e as medidas de segurança da NR-10 (Segurança em instalações " +
  "e serviços em eletricidade).";

export const MANUAL_GERAL = [
  "Antes de qualquer intervenção, o circuito é desligado no quadro, sinalizado e testado para confirmar a ausência de tensão.",
  "São usados materiais com certificação do Inmetro, com seção (bitola) de condutores e proteção adequadas à carga.",
  "Ao final, o funcionamento é testado na presença do cliente e o local é entregue limpo.",
];

export const MANUAL_POR_SERVICO: Record<string, string> = {
  "troca-de-tomada":
    "Retirada da tomada antiga, conferência das conexões e instalação de tomada no padrão NBR 14136, respeitando fase, neutro e terra.",
  "troca-instalacao-de-lampada":
    "Substituição ou instalação da lâmpada, conferindo soquete, tensão e potência compatíveis com o ponto de luz.",
  "instalacao-de-luminaria":
    "Fixação firme da luminária no ponto de luz, conexões isoladas e acabamento, com teste do comando pelo interruptor.",
  "instalacao-de-lustre":
    "Montagem e fixação do lustre em suporte adequado ao peso, conexões isoladas e teste de funcionamento.",
  "instalacao-de-fita-led":
    "Instalação da fita LED com fonte/driver compatível, emendas e conexões isoladas, fixada em perfil ou superfície limpa.",
  "instalacao-de-chuveiro":
    "Instalação do chuveiro com circuito exclusivo, condutor e disjuntor dimensionados para a potência e ligação ao aterramento.",
  "instalacao-de-ventilador-de-teto":
    "Fixação do ventilador em suporte firme, montagem das pás com balanceamento, ligação do controle e teste de todas as velocidades.",
  "instalacao-de-interruptor-simples":
    "Instalação do interruptor interrompendo o condutor fase, com conexões firmes e espelho bem fixado.",
  "instalacao-de-interruptor-duplo-triplo":
    "Instalação do interruptor de várias seções, identificando e ligando cada comando ao seu ponto de luz, com teste individual.",
  "ponto-para-ar-condicionado":
    "Criação de circuito exclusivo para o ar-condicionado, com condutor e disjuntor dimensionados para o aparelho e ligação ao aterramento.",
  "instalacao-de-aterramento":
    "Instalação de haste de aterramento, condutor de proteção (verde/amarelo) e conexões, interligados ao quadro de distribuição.",
  "instalacao-de-campainha":
    "Instalação do botão e da campainha (com ou sem fio), com fixação e teste de funcionamento.",
  "instalacao-de-ponto-de-energia-tomada-nova":
    "Criação de novo ponto de tomada a partir de circuito com capacidade disponível, com caixa, condutores e tomada no padrão NBR 14136.",
  "instalacao-de-sensor-de-presenca":
    "Instalação do sensor de presença no ponto de luz, com ajuste de alcance, tempo e sensibilidade conforme o ambiente.",
  "troca-de-disjuntor":
    "Substituição do disjuntor por modelo de corrente compatível com o condutor do circuito, com reaperto das conexões no quadro.",
  "manutencao-de-iluminacao":
    "Verificação dos pontos de luz, interruptores e conexões, com troca das peças com defeito informadas no orçamento.",
  "manutencao-de-aterramento":
    "Inspeção das conexões do sistema de aterramento, limpeza e reaperto, com substituição do que estiver danificado.",
  "revisao-de-quadro-de-energia":
    "Inspeção do quadro de distribuição: reaperto de conexões, conferência dos disjuntores em relação aos condutores e identificação dos circuitos.",
  "manutencao-eletrica-residencial":
    "Verificação geral da instalação (tomadas, interruptores, iluminação e quadro), com correção dos problemas listados no orçamento.",
  "reparo-de-curto-circuito":
    "Localização do ponto de curto-circuito, isolamento do trecho com defeito e substituição de condutores ou peças danificadas.",
  "troca-de-fiacao":
    "Substituição dos condutores por cabos novos com seção (bitola) adequada à carga, respeitando as cores de identificação de fase, neutro e terra.",
  "reparo-de-ventilador-de-teto":
    "Diagnóstico do ventilador e reparo ou troca da peça com defeito (capacitor, chave, controle ou conexões), com teste final.",
  "reparo-de-luminaria":
    "Diagnóstico da luminária e troca dos componentes com defeito (soquete, reator, driver ou conexões), com teste final.",
  "visita-tecnica":
    "Avaliação no local da instalação elétrica e das necessidades do cliente, para indicar a solução e o orçamento correto.",
  "atendimento-emergencial":
    "Atendimento prioritário para restabelecer a energia com segurança, isolando o defeito e indicando os reparos definitivos necessários.",
  "instalacao-de-eletroduto":
    "Instalação de eletroduto (aparente ou embutido) com fixação, curvas e caixas de passagem, para proteção mecânica dos condutores.",
  "identificacao-de-circuitos":
    "Mapeamento de cada disjuntor do quadro com os pontos que ele alimenta e identificação por etiquetas.",
};
