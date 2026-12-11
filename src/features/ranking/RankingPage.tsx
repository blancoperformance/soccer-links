import { useEffect, useState, type FormEvent } from "react";
import { ChevronDown, Crown, Trophy } from "lucide-react";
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
type Me = { pos: number; name: string; total: number; leader: number; toLead: number };

const brl = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 });

function useBoard() {
  const [board, setBoard] = useState<Board | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/ranking")
        .then((r) => r.json())
        .then((b) => alive && Array.isArray(b?.top) && setBoard(b))
        .catch(() => {});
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
const pad = (n: number) => String(n).padStart(2, "0");

const goTo = (id: string) =>
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

/** Faixa roxa no topo da página. */
function Strip({ now }: { now: number | null }) {
  const t = split(Date.parse(ranking.end) - (now ?? Date.parse(ranking.start)));
  return (
    <div className="relative z-40 bg-[#c000ff] text-white">
      <div className="mx-auto flex max-w-[520px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:max-w-[1240px] lg:px-8">
        <p className="min-w-0 text-[12.5px] leading-tight">
          <b className="font-semibold">
            Ranking<span className="hidden sm:inline"> de dezembro</span>
          </b>
          <span className="text-white/85"> · R$ 500 em jogos pro 1º</span>
          <span className="hidden text-white/85 sm:inline">
            {" "}
            · fecha em {t.d}d {pad(t.h)}h {pad(t.m)}m
          </span>
        </p>
        <button
          type="button"
          onClick={() => {
            track("links_clique", { item_name: "Ranking: barra do topo" });
            goTo("placar");
          }}
          className="shrink-0 rounded-full bg-white px-3 py-1.5 text-[12px] font-bold text-[#8a00c2]"
        >
          Ver placar
        </button>
      </div>
    </div>
  );
}

/** Texto da capa preta, no lugar do "Seu próximo jogo". */
function Hero({ now, board }: { now: number | null; board: Board | null }) {
  const xmas = Date.parse(ranking.christmas);
  const end = Date.parse(ranking.end);
  const toXmas = (now ?? 0) < xmas;
  const t = split((toXmas ? xmas : end) - (now ?? Date.parse(ranking.start)));
  const closed = now !== null && now > end;
  return (
    <>
      <p className="relative mt-6 flex items-center gap-2 text-[13px] font-semibold text-[#d77bff]">
        <Trophy className="h-4 w-4" strokeWidth={2} aria-hidden />
        Ranking de dezembro
      </p>
      <p className="font-display relative mt-2 text-[34px] font-semibold leading-[1.02]">
        R$ 500 em jogos
        <br />
        <span className="text-[#d77bff]">pra quem mais comprar.</span>
      </p>
      <p className="relative mt-3 max-w-[340px] text-[14px] leading-relaxed text-white/70">
        Vale de 10 a 31/12. Toda compra soma, até presente de Natal.
      </p>

      {closed ? (
        <p className="relative mt-5 text-[14px] font-semibold text-white">
          O ranking fechou. Resultado na {ranking.resultDay}.
        </p>
      ) : (
        <div className="relative mt-5">
          <p className="text-[11px] font-semibold uppercase tracking-[.14em] text-white/55">
            {toXmas ? "Faltam pro Natal" : "Faltam pro ranking fechar"}
          </p>
          <div className="mt-2 grid grid-cols-4 gap-2">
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
                <span className="font-display block text-[22px] font-semibold tabular-nums leading-none">
                  {now === null ? "--" : pad(v)}
                </span>
                <span className="mt-1 block text-[10.5px] text-white/55">{l}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {board && board.leader > 0 && !closed && (
        <p className="relative mt-4 rounded-[12px] bg-white/[.08] px-3.5 py-2.5 text-[13px] leading-snug text-white/85">
          Hoje o 1º está com <b className="text-white">{brl(board.leader)}</b>. Com{" "}
          <b className="text-[#d77bff]">{brl(board.leader + 0.01)}</b> em compras você passa ele.
        </p>
      )}
    </>
  );
}

/** Placar, consulta da posição e regras. Fica logo abaixo da capa. */
function Placar({ board }: { board: Board | null }) {
  const [open, setOpen] = useState(false);
  const [rules, setRules] = useState(false);
  const [pedido, setPedido] = useState("");
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "none" | "ok">("idle");
  const [me, setMe] = useState<Me | null>(null);

  const rows: (Row | null)[] = Array.from(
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
      } else setState("none");
    } catch {
      setState("none");
    }
  };

  return (
    <section
      id="placar"
      aria-label="Placar do ranking"
      className="mts-enter mt-4 scroll-mt-20 rounded-[24px] border border-mts-btn-border bg-mts-column p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display flex items-center gap-2.5 text-[22px] font-semibold text-mts-text">
          <span aria-hidden className="h-5 w-1.5 rounded-full bg-[#c000ff]" />
          Placar
        </h2>
        <span className="flex items-center gap-1.5 text-[12px] text-mts-muted">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          ao vivo{board ? ` · ${board.participants} na disputa` : ""}
        </span>
      </div>

      <ol className="mt-4 grid gap-2">
        {rows.map((r, i) => {
          const pos = i + 1;
          const mine = me && me.pos === pos;
          if (pos === 1)
            return (
              <li
                key={pos}
                className="relative flex items-center gap-3 overflow-hidden rounded-[18px] bg-[#c000ff] p-3.5 text-white shadow-[0_14px_40px_-16px_rgba(192,0,255,.9)]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20">
                  <Crown className="h-5 w-5" strokeWidth={2} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="font-display block truncate text-[17px] font-semibold leading-tight">
                    {r ? r.name : "Pode ser você"}
                    {mine ? " (você)" : ""}
                  </span>
                  <span className="mt-0.5 block text-[12px] text-white/85">
                    1º lugar · leva os R$ 500
                  </span>
                </span>
                <span className="font-display shrink-0 text-[17px] font-semibold tabular-nums">
                  {r ? brl(r.total) : "R$ 0,00"}
                </span>
              </li>
            );
          return (
            <li
              key={pos}
              className={`flex items-center gap-3 rounded-[14px] border px-3.5 py-2.5 ${mine ? "border-[#c000ff] bg-[var(--mts-glow)]" : "border-mts-btn-border bg-mts-btn"}`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--mts-glow)] text-[12px] font-bold text-mts-accent">
                {pos}º
              </span>
              <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-mts-text">
                {r ? r.name : <span className="text-mts-muted">Vaga aberta</span>}
                {mine ? " (você)" : ""}
              </span>
              <span className="shrink-0 text-[14px] font-semibold tabular-nums text-mts-text">
                {r ? brl(r.total) : "—"}
              </span>
            </li>
          );
        })}
      </ol>

      {me && me.pos > ranking.showTop && (
        <div className="mt-2 flex items-center gap-3 rounded-[14px] border border-[#c000ff] bg-[var(--mts-glow)] px-3.5 py-2.5">
          <span className="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full bg-[#c000ff] px-1.5 text-[12px] font-bold text-white">
            {me.pos}º
          </span>
          <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-mts-text">
            {me.name} (você)
          </span>
          <span className="shrink-0 text-[14px] font-semibold tabular-nums text-mts-text">
            {brl(me.total)}
          </span>
        </div>
      )}

      {state === "ok" && me && (
        <p className="mt-3 rounded-[14px] bg-[#0f0f0f] px-4 py-3 text-[13.5px] leading-snug text-white">
          {me.pos === 1 ? (
            <>Você tá em 1º. Segura até 31/12 que os R$ 500 são seus.</>
          ) : (
            <>
              Você tá em <b>{me.pos}º</b>. Faltam{" "}
              <b className="text-[#d77bff]">{brl(me.toLead)}</b> em compras pra passar o 1º.
            </>
          )}
        </p>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            track("links_clique", { item_name: "Ranking: escolher jogo" });
            goTo("loja");
          }}
          className="flex h-12 items-center justify-center rounded-[12px] bg-[#0f0f0f] text-[14px] font-semibold text-white hover:opacity-90"
        >
          Escolher meu jogo
        </button>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex h-12 items-center justify-center rounded-[12px] border border-mts-btn-border bg-mts-btn text-[14px] font-semibold text-mts-text hover:border-mts-ink"
        >
          Minha posição
        </button>
      </div>

      {open && (
        <form onSubmit={lookup} className="mt-3 grid gap-2">
          <p className="text-[12.5px] leading-snug text-mts-muted">
            Coloca o número de um pedido teu e o e-mail que você usou nele.
          </p>
          <input
            inputMode="numeric"
            placeholder="Nº do pedido"
            value={pedido}
            onChange={(e) => setPedido(e.target.value)}
            required
            className="h-12 rounded-[12px] border border-mts-btn-border bg-mts-btn px-4 text-[15px] text-mts-text outline-none placeholder:text-mts-muted focus:border-[#c000ff]"
          />
          <input
            type="email"
            placeholder="E-mail do pedido"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="h-12 rounded-[12px] border border-mts-btn-border bg-mts-btn px-4 text-[15px] text-mts-text outline-none placeholder:text-mts-muted focus:border-[#c000ff]"
          />
          <button
            type="submit"
            disabled={state === "loading"}
            className="h-12 rounded-[12px] bg-[#c000ff] text-[14px] font-semibold text-white disabled:opacity-70"
          >
            {state === "loading" ? "Buscando..." : "Ver minha posição"}
          </button>
          {state === "none" && (
            <p className="text-[13px] leading-snug text-[#c2185b]">
              Não achei esse pedido no ranking. Confere o número e o e-mail. Só contam pedidos pagos
              a partir de 10/12.
            </p>
          )}
        </form>
      )}

      <button
        type="button"
        onClick={() => setRules((v) => !v)}
        aria-expanded={rules}
        className="mt-3 flex w-full items-center justify-between border-t border-mts-btn-border pt-3 text-left text-[13px] font-semibold text-mts-text"
      >
        Como funciona
        <ChevronDown
          className={`h-4 w-4 text-mts-muted transition-transform ${rules ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      {rules && (
        <ol className="mt-2 grid list-decimal gap-1.5 pl-5 text-[13px] leading-relaxed text-mts-muted">
          {rankingRules.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ol>
      )}
    </section>
  );
}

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
      heroSlot={<Hero now={now} board={board} />}
      asideTop={<Placar board={board} />}
    />
  );
}
