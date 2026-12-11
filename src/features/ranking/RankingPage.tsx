import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Crown, Flame, Gamepad2, Gift, Trophy, Wallet } from "lucide-react";
import { games, isGame, productUrl, refPrice, type Game } from "@/features/public/games";
import { livePriceFrom, loadCatalog } from "@/features/public/store";
import { track } from "@/lib/tracking";
import { PublicPage } from "@/features/public/PublicPage";
import {
  campaign,
  community,
  contact,
  items,
  profile,
  quiz,
  quickAnswers,
  socials,
  theme,
  trust,
} from "@/features/public/content";
import { ranking, rankingRules } from "./config";

type Row = { pos: number; name: string; total: number };
type Board = { updatedAt: string; participants: number; top: Row[]; leader: number };
type Me = {
  pos: number;
  name: string;
  total: number;
  leader: number;
  leaderName: string;
  toLead: number;
  ahead: number;
  toTop10: number;
};

const brl = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 });
const pad = (n: number) => String(n).padStart(2, "0");

/* ---------- dados ---------- */

let shared: Promise<Board | null> | null = null;
let sharedAt = 0;
function fetchBoard(): Promise<Board | null> {
  if (!shared || Date.now() - sharedAt > 60000) {
    sharedAt = Date.now();
    shared = fetch("/api/ranking")
      .then((r) => r.json())
      .then((b) => (Array.isArray(b?.top) ? (b as Board) : null))
      .catch(() => null);
  }
  return shared;
}

export function useBoard() {
  const [board, setBoard] = useState<Board | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => fetchBoard().then((b) => alive && b && setBoard(b));
    load();
    const t = setInterval(load, 120000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  return board;
}

function useNow() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

function split(ms: number) {
  const left = Math.max(0, ms);
  return {
    d: Math.floor(left / 864e5),
    h: Math.floor((left % 864e5) / 36e5),
    m: Math.floor((left % 36e5) / 6e4),
    s: Math.floor((left % 6e4) / 1e3),
  };
}

const goTo = (id: string, block: ScrollLogicalPosition = "start") =>
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block });

const siteUrl = (content: string) => `${ranking.store}/?${ranking.utm}&utm_content=${content}`;
const first = (name: string) => name.split(" ")[0] ?? name;

/** Jogos que sozinhos cobrem a diferença: os mais baratos que passam do valor que falta. */
function useGapGames(gap: number) {
  const [list, setList] = useState<{ game: Game; price: number }[] | null>(null);
  useEffect(() => {
    if (gap <= 0) return;
    let on = true;
    void loadCatalog().then((cat) => {
      const seen = new Set<string>();
      const picks = games
        .filter(
          (g) =>
            isGame(g) &&
            (g.collections.includes("mais-vendidos") || g.collections.includes("lancamentos")),
        )
        .map((g) => ({
          game: g,
          price: cat ? (livePriceFrom(cat[g.slug] ?? null) ?? NaN) : refPrice(g),
        }))
        .filter((x) => Number.isFinite(x.price) && x.price >= gap)
        .sort((a, b) => a.price - b.price)
        .filter((x) => (seen.has(x.game.short) ? false : (seen.add(x.game.short), true)))
        .slice(0, 3);
      if (on) setList(picks);
    });
    return () => {
      on = false;
    };
  }, [gap]);
  return list;
}

function GapGames({ gap, label }: { gap: number; label: string }) {
  const list = useGapGames(gap);
  if (!list?.length) return null;
  return (
    <div className="mt-3">
      <p className="text-[12px] font-semibold uppercase tracking-[.12em] text-white/75">{label}</p>
      <div className="mt-2 grid gap-1.5">
        {list.map(({ game, price }) => (
          <a
            key={game.slug}
            href={`${productUrl(game)}?${ranking.utm}&utm_content=jogo-que-cobre`}
            onClick={() =>
              track("links_clique", { item_name: `Ranking: jogo que cobre (${game.short})` })
            }
            className="flex items-center justify-between gap-3 rounded-[12px] bg-white px-3.5 py-2.5 text-[#0f0f0f] transition hover:bg-white/90"
          >
            <span className="min-w-0">
              <span className="block truncate text-[13.5px] font-semibold">{game.short}</span>
              <span className="block text-[11.5px] text-[#6b6b73]">
                {game.platforms.join(" e ")}
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block text-[11px] text-[#6b6b73]">a partir de</span>
              <span className="block text-[14px] font-bold text-[#8a00c2]">{brl(price)}</span>
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}

const START = Date.parse(ranking.start);
const END = Date.parse(ranking.end);
const XMAS = Date.parse(ranking.christmas);

/** O card aparece no links do dia em que começa até 5 dias depois de fechar. */
export const isRankingOn = (now = Date.now()) => now >= START && now <= END + 5 * 864e5;

const goldText = {
  background: "linear-gradient(180deg,#ffffff 0%,#f1d2ff 45%,#c56bff 100%)",
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  color: "transparent",
} as const;

/* ---------- peças ---------- */

function Avatar({
  name,
  size = 44,
  lead = false,
}: {
  name: string;
  size?: number;
  lead?: boolean;
}) {
  return (
    <span
      className={`font-display flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-2 ${lead ? "ring-[#d77bff]" : "ring-white/15"}`}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.42,
        background: lead
          ? "linear-gradient(145deg,#e7a6ff 0%,#c000ff 55%,#6d00a8 100%)"
          : "linear-gradient(145deg,#3a3a44 0%,#1b1b22 100%)",
      }}
      aria-hidden
    >
      {name.charAt(0)}
    </span>
  );
}

function Podium({ top }: { top: (Row | null)[] }) {
  const height = ["h-[132px]", "h-[96px]", "h-[72px]"];
  return (
    <div className="grid grid-cols-3 items-end gap-2.5">
      {[1, 0, 2].map((i) => {
        const r = top[i] ?? null;
        const first = i === 0;
        return (
          <div key={i} className="flex min-w-0 flex-col items-center">
            {first && <Crown className="mb-1 h-6 w-6 text-[#d77bff]" strokeWidth={2} aria-hidden />}
            <Avatar name={r?.name ?? "?"} size={first ? 54 : 44} lead={first} />
            <span
              className={`mt-2 w-full truncate text-center font-semibold ${first ? "text-[15px] text-white" : "text-[13px] text-white/85"}`}
            >
              {r?.name ?? "Vaga aberta"}
            </span>
            <span
              className={`font-display text-center tabular-nums ${first ? "text-[15px] font-semibold text-[#e7a6ff]" : "text-[12.5px] text-white/60"}`}
            >
              {r ? brl(r.total) : "R$ 0,00"}
            </span>
            <div
              className={`mt-2.5 flex w-full items-start justify-center rounded-t-[16px] pt-3 ${height[i]} ${first ? "bg-[linear-gradient(180deg,#c000ff_0%,#7a00b3_100%)] shadow-[0_-12px_40px_-10px_rgba(192,0,255,.8)]" : "border border-b-0 border-white/10 bg-white/[.06]"}`}
            >
              <span
                className={`font-display font-black leading-none ${first ? "text-[40px] text-white" : "text-[28px] text-white/45"}`}
              >
                {i + 1}º
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Countdown({ now }: { now: number | null }) {
  const toXmas = (now ?? 0) < XMAS;
  const t = split((toXmas ? XMAS : END) - (now ?? START));
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[.16em] text-white/55">
        {toXmas ? "Faltam pro Natal" : "Faltam pro ranking fechar"}
      </p>
      <div className="mt-2 grid max-w-[340px] grid-cols-4 gap-2">
        {(
          [
            [t.d, "dias"],
            [t.h, "horas"],
            [t.m, "min"],
            [t.s, "seg"],
          ] as const
        ).map(([v, l]) => (
          <div
            key={l}
            className="rounded-[12px] border border-white/15 bg-white/[.06] py-2 text-center"
          >
            <span className="font-display block text-[24px] font-semibold tabular-nums leading-none text-white">
              {now === null ? "--" : pad(v)}
            </span>
            <span className="mt-1 block text-[10.5px] text-white/55">{l}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- faixa do topo ---------- */

function Strip({ now }: { now: number | null }) {
  const t = split(END - (now ?? START));
  return (
    <div className="relative z-40 bg-[#c000ff] text-white">
      <div className="mx-auto flex max-w-[520px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:max-w-[1240px] lg:px-8">
        <p className="min-w-0 text-[12.5px] leading-tight">
          <b className="font-semibold">R$ 500 em jogos pro 1º</b>
          <span className="text-white/85">
            {" "}
            · fecha em {t.d}d {pad(t.h)}h<span className="hidden sm:inline"> {pad(t.m)}m</span>
          </span>
        </p>
        <a
          href={siteUrl("barra-topo")}
          onClick={() =>
            track("links_clique", { item_name: "Ranking: barra do topo, ir pro site" })
          }
          className="shrink-0 rounded-full bg-white px-3 py-1.5 text-[12px] font-bold text-[#8a00c2] hover:bg-white/90"
        >
          Ir pro site
        </a>
      </div>
    </div>
  );
}

/* ---------- seção principal da /ranking ---------- */

function Show({ now, board }: { now: number | null; board: Board | null }) {
  const [pedido, setPedido] = useState("");
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "none" | "ok">("idle");
  const [me, setMe] = useState<Me | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const closed = now !== null && now > END;
  const top: (Row | null)[] = Array.from(
    { length: ranking.showTop },
    (_, i) => board?.top[i] ?? null,
  );

  const lookup = async (e: FormEvent) => {
    e.preventDefault();
    setState("loading");
    track("links_clique", { item_name: "Ranking: ver minha posição" });
    try {
      const r = await fetch(
        `/api/ranking?pedido=${encodeURIComponent(pedido)}&email=${encodeURIComponent(email)}`,
      );
      const j = await r.json();
      if (j?.me) {
        setMe(j.me);
        setState("ok");
        setTimeout(() => goTo("meu-resultado", "center"), 80);
      } else setState("none");
    } catch {
      setState("none");
    }
  };

  const buy = (where: string) => {
    track("links_clique", { item_name: `Ranking: escolher jogo (${where})` });
    goTo("loja");
  };

  return (
    <div className="mx-auto w-full max-w-[520px] px-4 pt-4 sm:px-6 lg:max-w-[1240px] lg:px-8 lg:pt-8">
      {/* palco */}
      <section
        className="relative overflow-hidden rounded-[28px] bg-[#0b0b0f] px-5 pb-6 pt-6 text-white sm:px-8 lg:px-10 lg:py-10"
        style={{
          backgroundImage:
            "radial-gradient(70% 60% at 85% 10%, rgba(192,0,255,.45), transparent 60%), radial-gradient(60% 50% at 0% 100%, rgba(192,0,255,.22), transparent 60%)",
        }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[.07] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:28px_28px]"
        />
        <div className="relative grid gap-8 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-12">
          <div>
            <div className="flex items-center justify-between gap-3">
              <a href="/" aria-label="Soccer Games">
                <img src="/logo-soccer.png" alt="Soccer Games" className="h-9 w-9" />
              </a>
              <span className="flex items-center gap-1.5 rounded-full border border-white/20 px-3 py-1 text-[11.5px] font-semibold text-white/85">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                Ao vivo{board ? ` · ${board.participants} na disputa` : ""}
              </span>
            </div>

            <p className="mt-6 flex items-center gap-2 text-[13px] font-semibold text-[#d77bff]">
              <Trophy className="h-4 w-4" strokeWidth={2} aria-hidden />
              Ranking de dezembro
            </p>
            <h1 className="font-display mt-2 leading-none">
              <span className="block text-[30px] font-semibold sm:text-[36px]">Ganhe</span>
              <span
                className="block text-[68px] font-black leading-[.95] tracking-[-.045em] sm:text-[84px]"
                style={{ ...goldText, filter: "drop-shadow(0 10px 40px rgba(192,0,255,.55))" }}
              >
                R$ 500
              </span>
              <span className="mt-1 block text-[22px] font-semibold leading-tight sm:text-[26px]">
                em jogos na Soccer.
              </span>
            </h1>
            <p className="mt-3 max-w-[400px] text-[14px] leading-relaxed text-white/70">
              Quem mais comprar até 31/12 leva. Cada pedido soma no teu nome, até presente de Natal.
            </p>

            <div className="mt-5">
              {closed ? (
                <p className="text-[15px] font-semibold">
                  O ranking fechou. Resultado na {ranking.resultDay}.
                </p>
              ) : (
                <Countdown now={now} />
              )}
            </div>

            <div className="mt-6 flex flex-wrap gap-2.5">
              <a
                href={siteUrl("palco")}
                onClick={() => track("links_clique", { item_name: "Ranking: palco, ir pro site" })}
                className="flex h-12 items-center gap-2 rounded-[12px] bg-[#c000ff] px-5 text-[15px] font-semibold text-white shadow-[0_14px_40px_-12px_rgba(192,0,255,.9)] transition hover:brightness-110"
              >
                Comprar no site
                <ArrowRight className="h-4 w-4" aria-hidden />
              </a>
              <button
                type="button"
                onClick={() => goTo("minha-posicao", "center")}
                className="flex h-12 items-center rounded-[12px] border border-white/25 px-5 text-[15px] font-semibold text-white transition hover:border-white/60"
              >
                Ver minha posição
              </button>
            </div>
          </div>

          <div>
            <Podium top={top} />
            {board && board.leader > 0 && !closed && (
              <div className="mt-4 grid gap-2">
                {top[1] && (
                  <p className="flex items-start gap-2.5 rounded-[14px] border border-[#c000ff]/40 bg-[#c000ff]/15 px-4 py-3 text-[13.5px] leading-snug text-white/90">
                    <Flame className="mt-0.5 h-4 w-4 shrink-0 text-[#e7a6ff]" aria-hidden />
                    <span>
                      {first(top[0]!.name)} tá só{" "}
                      <b className="text-[#e7a6ff]">{brl(top[0]!.total - top[1].total)}</b> na
                      frente de {first(top[1].name)}. O 1º pode mudar a qualquer compra.
                    </span>
                  </p>
                )}
                <div className="grid grid-cols-2 gap-2 text-center">
                  <p className="rounded-[14px] bg-white/[.06] px-3 py-2.5">
                    <span className="block text-[11px] text-white/60">Pra assumir o 1º</span>
                    <span className="font-display block text-[17px] font-semibold text-white">
                      {brl(board.leader + 0.01)}
                    </span>
                  </p>
                  <p className="rounded-[14px] bg-white/[.06] px-3 py-2.5">
                    <span className="block text-[11px] text-white/60">Pra entrar no top 10</span>
                    <span className="font-display block text-[17px] font-semibold text-white">
                      {brl((top[ranking.showTop - 1]?.total ?? 0) + 0.01)}
                    </span>
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* como funciona */}
      <section aria-label="Como funciona" className="mt-4 grid gap-2.5 sm:grid-cols-3">
        {(
          [
            [Gamepad2, "1. Compra seu jogo", "Qualquer jogo de PS4 ou PS5 na loja, de 10 a 31/12."],
            [
              Wallet,
              "2. Tudo soma",
              "Cada pedido pago soma no seu CPF. Comprou mais de uma vez, acumula.",
            ],
            [
              Gift,
              "3. O 1º leva R$ 500",
              "Maior total em 31/12 ganha R$ 500 em vale-compra na Soccer.",
            ],
          ] as const
        ).map(([Icon, title, text]) => (
          <div
            key={title}
            className="flex items-start gap-3 rounded-[18px] border border-mts-btn-border bg-mts-column p-4"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--mts-glow)] text-mts-accent">
              <Icon className="h-5 w-5" strokeWidth={1.8} aria-hidden />
            </span>
            <span>
              <span className="font-display block text-[16px] font-semibold text-mts-text">
                {title}
              </span>
              <span className="mt-0.5 block text-[13px] leading-snug text-mts-muted">{text}</span>
            </span>
          </div>
        ))}
      </section>

      {/* placar completo + minha posição */}
      <section className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_1fr] lg:items-start">
        <div className="rounded-[24px] border border-mts-btn-border bg-mts-column p-4 sm:p-5">
          <h2 className="font-display flex items-center gap-2.5 text-[20px] font-semibold text-mts-text">
            <span aria-hidden className="h-5 w-1.5 rounded-full bg-[#c000ff]" />
            Placar completo
          </h2>
          <p className="mt-1 text-[12.5px] text-mts-muted">
            Total comprado por pessoa desde 10/12. Atualiza sozinho.
          </p>
          <ol className="mt-4 grid gap-1.5">
            {top.map((r, i) => {
              const pos = i + 1;
              const mine = me && me.pos === pos;
              const lead = pos === 1;
              return (
                <li
                  key={pos}
                  className={`flex items-center gap-3 rounded-[14px] px-3 py-2.5 ${lead ? "bg-[#0f0f0f] text-white" : mine ? "border border-[#c000ff] bg-[var(--mts-glow)]" : "bg-mts-page"}`}
                >
                  <span
                    className={`flex h-7 w-8 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${lead ? "bg-[#c000ff] text-white" : "bg-[var(--mts-glow)] text-mts-accent"}`}
                  >
                    {pos}º
                  </span>
                  <span
                    className={`min-w-0 flex-1 truncate text-[14px] font-medium ${lead ? "text-white" : "text-mts-text"}`}
                  >
                    {r ? r.name : <span className="text-mts-muted">Vaga aberta</span>}
                    {mine ? " (você)" : ""}
                    {lead && r ? (
                      <span className="ml-2 text-[11.5px] font-semibold text-[#d77bff]">
                        leva R$ 500
                      </span>
                    ) : null}
                    {!lead && r && top[0] ? (
                      <span className="block text-[11.5px] font-normal text-mts-muted">
                        a {brl(top[0].total - r.total)} do 1º
                      </span>
                    ) : null}
                  </span>
                  <span
                    className={`shrink-0 text-[14px] font-semibold tabular-nums ${lead ? "text-white" : "text-mts-text"}`}
                  >
                    {r ? brl(r.total) : "—"}
                  </span>
                </li>
              );
            })}
            {me && me.pos > ranking.showTop && (
              <li className="flex items-center gap-3 rounded-[14px] border border-[#c000ff] bg-[var(--mts-glow)] px-3 py-2.5">
                <span className="flex h-7 min-w-8 shrink-0 items-center justify-center rounded-full bg-[#c000ff] px-1.5 text-[12px] font-bold text-white">
                  {me.pos}º
                </span>
                <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-mts-text">
                  {me.name} (você)
                </span>
                <span className="shrink-0 text-[14px] font-semibold tabular-nums text-mts-text">
                  {brl(me.total)}
                </span>
              </li>
            )}
          </ol>
        </div>

        <div className="grid gap-4">
          <form
            id="minha-posicao"
            onSubmit={lookup}
            className="scroll-mt-6 rounded-[24px] bg-[radial-gradient(120%_100%_at_100%_0%,#ff2d87_0%,#a400d6_45%,#8a00c2_100%)] p-5 text-white"
          >
            <h2 className="font-display text-[20px] font-semibold">Em que lugar eu tô?</h2>
            <p className="mt-1 text-[13px] leading-snug text-white/85">
              Coloca o número de um pedido teu e o e-mail que você usou nele.
            </p>
            <div className="mt-4 grid gap-2">
              <input
                inputMode="numeric"
                placeholder="Nº do pedido"
                value={pedido}
                onChange={(e) => setPedido(e.target.value)}
                required
                className="h-12 rounded-[12px] bg-white px-4 text-[15px] text-[#0f0f0f] outline-none placeholder:text-[#8d8b96]"
              />
              <input
                type="email"
                placeholder="E-mail do pedido"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="h-12 rounded-[12px] bg-white px-4 text-[15px] text-[#0f0f0f] outline-none placeholder:text-[#8d8b96]"
              />
              <button
                type="submit"
                disabled={state === "loading"}
                className="h-12 rounded-[12px] bg-[#0f0f0f] text-[15px] font-semibold text-white transition hover:bg-black disabled:opacity-70"
              >
                {state === "loading" ? "Buscando..." : "Ver minha posição"}
              </button>
            </div>
            {state === "ok" && me && (
              <div id="meu-resultado" className="mt-3 scroll-mt-6 rounded-[16px] bg-black/25 p-4">
                <p className="text-[13px] text-white/80">{first(me.name)}, você tá em</p>
                <p className="font-display text-[40px] font-black leading-none">{me.pos}º lugar</p>
                <p className="mt-2 text-[14px] leading-snug text-white">
                  {me.pos === 1 ? (
                    <>
                      Os R$ 500 hoje são seus. Mas o 2º tá só{" "}
                      <b className="text-[#ffd6f5]">{brl(me.ahead)}</b> atrás. Mais um jogo e você
                      abre vantagem.
                    </>
                  ) : me.toLead <= 150 ? (
                    <>
                      Falta pouco. Com <b className="text-[#ffd6f5]">{brl(me.toLead)}</b> você passa{" "}
                      {first(me.leaderName)} e assume o 1º.
                    </>
                  ) : me.toTop10 > 0 ? (
                    <>
                      Com <b className="text-[#ffd6f5]">{brl(me.toTop10)}</b> você entra no top 10.
                      Pro 1º faltam {brl(me.toLead)}.
                    </>
                  ) : (
                    <>
                      Faltam <b className="text-[#ffd6f5]">{brl(me.toLead)}</b> pra passar{" "}
                      {first(me.leaderName)}. Dá pra chegar até 31/12.
                    </>
                  )}
                </p>
                <GapGames
                  gap={me.pos === 1 ? me.ahead : me.toLead}
                  label={
                    me.pos === 1 ? "Um desses e você abre vantagem" : "Só um desses já te põe em 1º"
                  }
                />
                <a
                  href={siteUrl("minha-posicao")}
                  onClick={() =>
                    track("links_clique", { item_name: "Ranking: minha posição, comprar agora" })
                  }
                  className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-[12px] bg-white text-[15px] font-bold text-[#8a00c2]"
                >
                  {me.pos === 1 ? "Garantir meu 1º lugar" : "Comprar agora e subir"}
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </a>
              </div>
            )}
            {state === "none" && (
              <p className="mt-3 rounded-[12px] bg-black/25 px-3.5 py-2.5 text-[13px] leading-snug">
                Não achei esse pedido. Confere o número e o e-mail. Só contam pedidos pagos a partir
                de 10/12.
              </p>
            )}
          </form>

          <div className="rounded-[24px] border border-mts-btn-border bg-mts-column p-5">
            <button
              type="button"
              onClick={() => setRulesOpen((v) => !v)}
              aria-expanded={rulesOpen}
              className="flex w-full items-center justify-between text-left"
            >
              <span className="font-display text-[16px] font-semibold text-mts-text">
                Regras do ranking
              </span>
              <span className="text-[13px] font-semibold text-mts-accent">
                {rulesOpen ? "Fechar" : "Ler"}
              </span>
            </button>
            {rulesOpen && (
              <ol className="mt-3 grid list-decimal gap-1.5 pl-5 text-[13px] leading-relaxed text-mts-muted">
                {rankingRules.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </section>

      <p className="mt-8 text-center text-[12px] font-semibold uppercase tracking-[.16em] text-mts-muted">
        Escolha seu jogo e suba no placar
      </p>
    </div>
  );
}

/* ---------- card no links principal ---------- */

export function RankingTeaser() {
  const board = useBoard();
  const now = useNow();
  if (now !== null && !isRankingOn(now)) return null;
  const closed = now !== null && now > END;
  const t = split(END - (now ?? START));
  const top = [0, 1, 2].map((i) => board?.top[i] ?? null);
  return (
    <a
      href="/ranking"
      onClick={() =>
        track("links_clique", { item_name: "Ranking: card do links", item_url: "/ranking" })
      }
      className="mts-enter group relative mt-4 block overflow-hidden rounded-[24px] bg-[#0b0b0f] p-5 text-white transition-transform active:scale-[.99]"
      style={{
        backgroundImage:
          "radial-gradient(90% 80% at 100% 0%, rgba(192,0,255,.55), transparent 60%), radial-gradient(70% 60% at 0% 100%, rgba(255,45,135,.18), transparent 60%)",
      }}
    >
      <span className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#d77bff]">
          <Trophy className="h-4 w-4" strokeWidth={2} aria-hidden />
          Ranking de dezembro
        </span>
        <span className="flex items-center gap-1.5 text-[11.5px] text-white/70">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          {closed ? "fechado" : `fecha em ${t.d}d ${pad(t.h)}h`}
        </span>
      </span>
      <span className="mt-2 flex items-end gap-3">
        <span
          className="font-display shrink-0 whitespace-nowrap text-[56px] font-black leading-[.85] tracking-[-.05em]"
          style={goldText}
        >
          R$ 500
        </span>
        <span className="pb-1 text-[13px] leading-tight text-white/80">
          em jogos pra quem
          <br />
          mais comprar até 31/12
        </span>
      </span>
      <span className="mt-4 grid gap-1.5">
        {top.map((r, i) => (
          <span
            key={i}
            className={`flex items-center gap-2.5 rounded-[12px] px-3 py-2 ${i === 0 ? "bg-[#c000ff]" : "bg-white/[.07]"}`}
          >
            <span className="w-6 text-[12px] font-bold text-white/80">{i + 1}º</span>
            <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium">
              {r?.name ?? "Vaga aberta"}
            </span>
            <span className="text-[13.5px] font-semibold tabular-nums">
              {r ? brl(r.total) : "—"}
            </span>
          </span>
        ))}
      </span>
      <span className="mt-4 flex items-center justify-between rounded-[12px] bg-white px-4 py-3 text-[14px] font-bold text-[#8a00c2]">
        Ver placar e minha posição
        <ArrowRight
          className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
          aria-hidden
        />
      </span>
    </a>
  );
}

/* ---------- página ---------- */

export function RankingPage() {
  const now = useNow();
  const board = useBoard();
  return (
    <PublicPage
      profile={profile}
      socials={socials}
      items={items}
      campaign={campaign}
      quiz={quiz}
      whatsapp={contact.whatsapp}
      hours={contact.hours}
      theme={theme}
      trust={trust}
      quickAnswers={quickAnswers}
      community={community}
      topStrip={<Strip now={now} />}
      topSlot={<Show now={now} board={board} />}
    />
  );
}
