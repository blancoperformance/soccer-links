import { createFileRoute } from "@tanstack/react-router";
import { ranking } from "@/features/ranking/config";
import { buildRanking, fetchRankOrders, lookup, toBoard, type RankEntry } from "@/lib/ranking";

/**
 * Placar público do Ranking de dezembro.
 *   GET /api/ranking                          -> placar (só valores)
 *   GET /api/ranking?pedido=6891&email=x@y.z  -> posição de quem fez esse pedido
 * Lê a Nuvemshop no servidor, com cache de 3 minutos.
 */
const env = (k: string) => {
  try {
    return (process.env[k] ?? "").trim();
  } catch {
    return "";
  }
};

const json = (body: unknown, status = 200, cache = "public, s-maxage=120, stale-while-revalidate=300") =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": cache },
  });

let cached: { at: number; list: RankEntry[]; truncated: boolean } | null = null;
const TTL = 3 * 60 * 1000;

async function getList(): Promise<{ list: RankEntry[]; truncated: boolean } | { error: string }> {
  if (cached && Date.now() - cached.at < TTL) return cached;
  const storeId = env("NUVEMSHOP_STORE_ID");
  const token = env("NUVEMSHOP_TOKEN");
  if (!storeId || !token) return { error: "token" };
  const from = new Date(ranking.start);
  const endMs = Date.parse(ranking.end);
  const to = new Date(Math.min(Date.now(), endMs));
  if (to <= from) return { list: [], truncated: false };
  try {
    const { orders, truncated } = await fetchRankOrders(storeId, token, from, to);
    cached = { at: Date.now(), list: buildRanking(orders, endMs), truncated };
    return cached;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[api/ranking] Nuvemshop:", msg);
    if (cached) return cached;
    return { error: msg === "scope" || msg === "invalid" ? msg : "api" };
  }
}

export const Route = createFileRoute("/api/ranking")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const got = await getList();
        if ("error" in got) return json({ error: got.error }, 200, "no-store");
        const q = new URL(request.url).searchParams;
        const pedido = q.get("pedido");
        const email = q.get("email");
        if (pedido || email) {
          const me = lookup(got.list, pedido ?? "", email ?? "");
          return json({ me }, 200, "private, no-store");
        }
        return json(toBoard(got.list, ranking.showTop, got.truncated));
      },
    },
  },
});
