/**
 * Placar do Ranking de dezembro, lido direto da Nuvemshop.
 * Soma os pedidos pagos de cada CPF no período. Nada de dado pessoal sai daqui: o placar público
 * só leva valores. A consulta individual só responde a quem informa o número do pedido e o
 * e-mail usado nele, e devolve só a posição e o total daquela pessoa.
 */

export interface RankOrder {
  number?: number | string;
  created_at?: string;
  paid_at?: string | null;
  total?: string | number;
  status?: string;
  payment_status?: string;
  contact_identification?: string | null;
  contact_email?: string | null;
  contact_name?: string | null;
  customer?: { name?: string | null } | null;
}

export interface RankEntry {
  key: string;
  name: string;
  total: number;
  /** Momento em que chegou no total atual (desempate). */
  reachedAt: number;
  orders: { number: string; email: string }[];
}

export interface Board {
  updatedAt: string;
  participants: number;
  top: { pos: number; name: string; total: number }[];
  leader: number;
  truncated: boolean;
}

const num = (v: unknown) => {
  const n = typeof v === "number" ? v : Number(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};

const MAX_PAGES = 40;

const LINKS = new Set(["de", "da", "do", "das", "dos", "e", "di", "du"]);
const cap = (w: string) => w.charAt(0).toLocaleUpperCase("pt-BR") + w.slice(1).toLocaleLowerCase("pt-BR");
/** "LUCAS ALVES BLANCO" -> "Lucas B." Só o primeiro nome e a inicial do último sobrenome. */
export function shortName(full: string): string {
  const words = full.trim().split(/\s+/).filter((w) => w && !LINKS.has(w.toLowerCase()));
  if (!words.length) return "Comprador";
  const first = cap(words[0]!);
  if (words.length === 1) return first;
  return `${first} ${words[words.length - 1]!.charAt(0).toLocaleUpperCase("pt-BR")}.`;
}

export async function fetchRankOrders(
  storeId: string,
  token: string,
  from: Date,
  to: Date,
  fetcher: typeof fetch = fetch,
): Promise<{ orders: RankOrder[]; truncated: boolean }> {
  const orders: RankOrder[] = [];
  let truncated = false;
  for (let page = 1; page <= MAX_PAGES; page++) {
    const q = new URLSearchParams({
      payment_status: "paid",
      created_at_min: from.toISOString(),
      created_at_max: to.toISOString(),
      per_page: "200",
      page: String(page),
      fields:
        "number,created_at,paid_at,total,status,payment_status,contact_identification,contact_email,contact_name,customer",
    });
    const r = await fetcher(
      `https://api.nuvemshop.com.br/v1/${encodeURIComponent(storeId)}/orders?${q.toString()}`,
      {
        headers: {
          Authentication: `bearer ${token}`,
          "User-Agent": "Soccer Games Links (links.lojasoccergames.com.br)",
          Accept: "application/json",
        },
      },
    );
    if (r.status === 404) break;
    if (r.status === 401) throw new Error("invalid");
    if (r.status === 403) throw new Error("scope");
    if (!r.ok) throw new Error(`api ${r.status}`);
    const list = (await r.json()) as RankOrder[];
    orders.push(...list);
    if (list.length < 200) break;
    if (page === MAX_PAGES) truncated = true;
  }
  return { orders, truncated };
}

/** Soma por CPF. Pedido sem CPF, com CNPJ, cancelado ou não pago fica de fora. */
export function buildRanking(orders: RankOrder[], endMs: number): RankEntry[] {
  const map = new Map<string, RankEntry>();
  const sorted = [...orders].sort(
    (a, b) => Date.parse(a.paid_at || a.created_at || "") - Date.parse(b.paid_at || b.created_at || ""),
  );
  for (const o of sorted) {
    if (o.status === "cancelled" || o.payment_status !== "paid") continue;
    const doc = String(o.contact_identification ?? "").replace(/\D/g, "");
    if (doc.length !== 11) continue;
    const when = Date.parse(o.paid_at || o.created_at || "");
    if (!Number.isFinite(when) || when > endMs) continue;
    const e = map.get(doc) ?? {
      key: doc,
      name: shortName(String(o.contact_name || o.customer?.name || "")),
      total: 0,
      reachedAt: when,
      orders: [],
    };
    e.total = Math.round((e.total + num(o.total)) * 100) / 100;
    e.reachedAt = when;
    e.orders.push({
      number: String(o.number ?? ""),
      email: String(o.contact_email ?? "").trim().toLowerCase(),
    });
    map.set(doc, e);
  }
  return [...map.values()].sort((a, b) => b.total - a.total || a.reachedAt - b.reachedAt);
}

export function toBoard(list: RankEntry[], showTop: number, truncated: boolean): Board {
  return {
    updatedAt: new Date().toISOString(),
    participants: list.length,
    top: list.slice(0, showTop).map((e, i) => ({ pos: i + 1, name: e.name, total: e.total })),
    leader: list[0]?.total ?? 0,
    truncated,
  };
}

/** Posição de quem informou um pedido e o e-mail dele. null = não achou ou não bate. */
export function lookup(
  list: RankEntry[],
  order: string,
  email: string,
): {
  pos: number;
  name: string;
  total: number;
  leader: number;
  leaderName: string;
  toLead: number;
  /** Vantagem sobre o 2º (só quando é o 1º). */
  ahead: number;
  /** Quanto falta pro top 10 (0 = já está). */
  toTop10: number;
} | null {
  const o = order.replace(/\D/g, "");
  const m = email.trim().toLowerCase();
  if (!o || !m) return null;
  const idx = list.findIndex((e) => e.orders.some((x) => x.number === o && x.email === m));
  if (idx < 0) return null;
  const leader = list[0]!.total;
  const me = list[idx]!;
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const tenth = list[9]?.total ?? 0;
  return {
    pos: idx + 1,
    name: me.name,
    total: me.total,
    leader,
    leaderName: list[0]!.name,
    toLead: idx === 0 ? 0 : r2(leader - me.total + 0.01),
    ahead: idx === 0 ? r2(me.total - (list[1]?.total ?? 0)) : 0,
    toTop10: idx < 10 ? 0 : r2(tenth - me.total + 0.01),
  };
}
