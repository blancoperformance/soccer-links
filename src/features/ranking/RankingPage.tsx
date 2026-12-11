import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ranking, rankingRules } from "./config";
import { seller } from "@/features/public/content";
import "./ranking.css";

type Board = {
  updatedAt: string;
  participants: number;
  top: { pos: number; total: number }[];
  leader: number;
  error?: string;
};
type Me = { pos: number; total: number; leader: number; toLead: number } | null;

const brl = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 });

const shop = (path = "/") => `${ranking.store}${path}?${ranking.utm}`;

function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

function Countdown() {
  const now = useNow();
  const xmas = Date.parse(ranking.christmas);
  const end = Date.parse(ranking.end);
  const toXmas = now < xmas;
  const target = toXmas ? xmas : end;
  const left = Math.max(0, target - now);
  const d = Math.floor(left / 864e5);
  const h = Math.floor((left % 864e5) / 36e5);
  const m = Math.floor((left % 36e5) / 6e4);
  const s = Math.floor((left % 6e4) / 1e3);
  const cells = [
    [d, "dias"],
    [h, "horas"],
    [m, "min"],
    [s, "seg"],
  ] as const;
  if (now > end) return <p className="rk-count__done">O ranking fechou. Resultado na {ranking.resultDay}.</p>;
  return (
    <div className="rk-count" aria-live="off">
      <p className="rk-count__label">{toXmas ? "Faltam pro Natal" : "Faltam pro ranking fechar"}</p>
      <div className="rk-count__cells">
        {cells.map(([v, l]) => (
          <div key={l} className="rk-count__cell">
            <span className="rk-count__num">{String(v).padStart(2, "0")}</span>
            <span className="rk-count__unit">{l}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Trophy() {
  return (
    <svg className="rk-trophy" viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <linearGradient id="rkg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff1b8" />
          <stop offset="0.45" stopColor="#f5c542" />
          <stop offset="1" stopColor="#b97a12" />
        </linearGradient>
      </defs>
      <path
        d="M34 18h52v14c0 22-11 38-26 40-15-2-26-18-26-40V18z"
        fill="url(#rkg)"
      />
      <path
        d="M34 26H20c0 16 8 26 20 28M86 26h14c0 16-8 26-20 28"
        fill="none"
        stroke="url(#rkg)"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <rect x="54" y="72" width="12" height="16" fill="url(#rkg)" />
      <rect x="38" y="88" width="44" height="12" rx="3" fill="url(#rkg)" />
      <path d="M48 36c4 10 20 10 24 0" fill="none" stroke="#7a4b05" strokeWidth="4" strokeLinecap="round" opacity=".55" />
    </svg>
  );
}

function Placar() {
  const [board, setBoard] = useState<Board | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/ranking")
        .then((r) => r.json())
        .then((b) => alive && setBoard(b))
        .catch(() => {});
    load();
    const t = setInterval(load, 120000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  const rows = useMemo(() => {
    const top = board?.top ?? [];
    return Array.from({ length: ranking.showTop }, (_, i) => top[i] ?? { pos: i + 1, total: 0 });
  }, [board]);

  return (
    <section className="rk-card rk-board" id="placar">
      <div className="rk-board__head">
        <h2>Placar ao vivo</h2>
        <span className="rk-live">
          <i /> atualiza sozinho
        </span>
      </div>
      <ol className="rk-board__list">
        {rows.map((r) => (
          <li key={r.pos} className={`rk-row ${r.pos === 1 ? "rk-row--first" : ""}`}>
            <span className="rk-row__pos">{r.pos}º</span>
            <span className="rk-row__who">{r.pos === 1 ? "Quem leva os R$ 500 hoje" : "Comprador"}</span>
            <span className="rk-row__val">{r.total ? brl(r.total) : "—"}</span>
          </li>
        ))}
      </ol>
      <p className="rk-board__foot">
        {board?.leader ? (
          <>
            Pra passar o 1º lugar agora: <strong>{brl(board.leader + 0.01)}</strong> em compras.
          </>
        ) : (
          <>Ainda dá pra ser o primeiro. Qualquer compra já te põe na frente.</>
        )}
      </p>
      <p className="rk-board__note">Sem nome de ninguém, só valores.</p>
    </section>
  );
}

function MinhaPosicao() {
  const [pedido, setPedido] = useState("");
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "none" | "ok">("idle");
  const [me, setMe] = useState<Me>(null);

  const go = async (e: FormEvent) => {
    e.preventDefault();
    setState("loading");
    try {
      const r = await fetch(
        `/api/ranking?pedido=${encodeURIComponent(pedido)}&email=${encodeURIComponent(email)}`,
      );
      const j = await r.json();
      if (j.me) {
        setMe(j.me);
        setState("ok");
      } else setState("none");
    } catch {
      setState("none");
    }
  };

  return (
    <section className="rk-card rk-me">
      <h2>Ver minha posição</h2>
      <p className="rk-me__sub">Coloca o número de um pedido teu e o e-mail que você usou nele.</p>
      <form onSubmit={go} className="rk-me__form">
        <input
          inputMode="numeric"
          placeholder="Nº do pedido"
          value={pedido}
          onChange={(e) => setPedido(e.target.value)}
          required
        />
        <input
          type="email"
          placeholder="E-mail do pedido"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <button type="submit" disabled={state === "loading"}>
          {state === "loading" ? "Buscando..." : "Ver posição"}
        </button>
      </form>
      {state === "ok" && me && (
        <div className="rk-me__res">
          {me.pos === 1 ? (
            <p>
              Você tá em <strong>1º lugar</strong> com {brl(me.total)}. Segura até 31/12.
            </p>
          ) : (
            <p>
              Você tá em <strong>{me.pos}º</strong> com {brl(me.total)}. Faltam{" "}
              <strong>{brl(me.toLead)}</strong> pra passar o 1º.
            </p>
          )}
          <a className="rk-btn rk-btn--gold" href={shop("/")}>
            Escolher meu próximo jogo
          </a>
        </div>
      )}
      {state === "none" && (
        <p className="rk-me__err">
          Não achei esse pedido no ranking. Confere o número e o e-mail. Só contam pedidos pagos a
          partir de 10/12.
        </p>
      )}
    </section>
  );
}

export function RankingPage() {
  return (
    <main className="rk">
      <div className="rk-glow" aria-hidden="true" />
      <header className="rk-top rk-wrap">
        <a href="/" aria-label="Soccer Games">
          <img src="/logo-soccer.png" alt="Soccer Games" className="rk-logo" />
        </a>
        <a className="rk-top__link" href="/">
          Ver os jogos
        </a>
      </header>

      <section className="rk-hero rk-wrap">
        <p className="rk-kicker">Ranking de dezembro</p>
        <Trophy />
        <h1 className="rk-prize">
          <span className="rk-prize__cur">R$</span>500
          <span className="rk-prize__sub">em jogos</span>
        </h1>
        <p className="rk-lead">
          Quem mais comprar na Soccer até 31/12 leva. Toda compra conta, até presente de Natal.
        </p>
        <Countdown />
        <div className="rk-ctas">
          <a className="rk-btn rk-btn--gold" href={shop("/")}>
            Escolher meu jogo
          </a>
          <a className="rk-btn rk-btn--ghost" href="#placar">
            Ver o placar
          </a>
        </div>
      </section>

      <div className="rk-wrap rk-grid">
        <Placar />
        <MinhaPosicao />
      </div>

      <section className="rk-wrap rk-shop">
        <h2>Bora subir no placar</h2>
        <div className="rk-shop__grid">
          <a className="rk-tile" href={shop("/lancamentos/")}>
            <strong>Lançamentos</strong>
            <span>GTA VI, FC 27 e o que acabou de sair</span>
          </a>
          <a className="rk-tile" href={shop("/playstation-5/")}>
            <strong>PS5</strong>
            <span>Mídia digital no teu e-mail em minutos</span>
          </a>
          <a className="rk-tile" href={shop("/playstation-4/")}>
            <strong>PS4</strong>
            <span>Clássico que você nunca jogou</span>
          </a>
          <a className="rk-tile" href="/">
            <strong>Todos os jogos</strong>
            <span>Busca, preço e compra direto</span>
          </a>
        </div>
      </section>

      <section className="rk-wrap rk-rules">
        <h2>Regras</h2>
        <ol>
          {rankingRules.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ol>
      </section>

      <footer className="rk-wrap rk-foot">
        <p>
          {seller.legalName} · CNPJ {seller.cnpj} · WhatsApp{" "}
          <a href={seller.whatsappUrl}>{seller.whatsappLabel}</a>
        </p>
        <p className="rk-foot__marks">{seller.marks}</p>
      </footer>

      <div className="rk-sticky">
        <a className="rk-btn rk-btn--gold" href={shop("/")}>
          Escolher meu jogo
        </a>
      </div>
    </main>
  );
}
