import { createFileRoute } from "@tanstack/react-router";
import { RankingPage } from "@/features/ranking/RankingPage";

const TITLE = "Ranking de dezembro · R$ 500 em jogos | Soccer Games";
const DESC =
  "Quem mais comprar na Soccer Games até 31/12 leva R$ 500 em jogos. Toda compra conta, até presente de Natal. Veja o placar ao vivo.";

export const Route = createFileRoute("/ranking")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://links.lojasoccergames.com.br/ranking" },
    ],
    links: [{ rel: "canonical", href: "https://links.lojasoccergames.com.br/ranking" }],
  }),
  component: RankingPage,
});
