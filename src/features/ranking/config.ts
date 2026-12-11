/**
 * Ranking de dezembro da Soccer Games (decidido pelo Lucas em 10/12/2026):
 * quem mais comprar no período leva R$ 500 em vale-compra pra gastar em janeiro. Só o 1º lugar.
 * Conta a soma dos pedidos pagos de cada CPF. Pedido cancelado ou estornado não conta.
 */
export const ranking = {
  start: "2026-12-10T00:00:00-03:00",
  end: "2026-12-31T23:59:59-03:00",
  christmas: "2026-12-25T00:00:00-03:00",
  prize: 500,
  /** Dia em que o resultado sai e o vale é entregue. */
  resultDay: "segunda, 04/01",
  voucherUntil: "31/01/2027",
  /** Quantas posições aparecem no placar. */
  showTop: 10,
  store: "https://lojasoccergames.com.br",
  utm: "utm_source=links&utm_medium=ranking&utm_campaign=ranking-dez26",
};

export const rankingRules = [
  "Vale de 10/12 até 31/12, às 23h59 (horário de Brasília).",
  "Conta a soma de todos os pedidos pagos no mesmo CPF dentro do período. Presente de Natal também conta.",
  "Pedido cancelado, estornado ou com chargeback sai da conta.",
  "Quem tiver a maior soma em 31/12 leva R$ 500 em vale-compra na Soccer Games, pra usar até 31/01/2027.",
  "Empate: leva quem chegou primeiro no valor.",
  "O resultado sai na segunda, 04/01, e o vale vai pelo WhatsApp ou e-mail do pedido. O vale não é trocado por dinheiro.",
  "O placar mostra só o primeiro nome e a inicial do sobrenome, e atualiza sozinho a cada poucos minutos.",
];
