import type { ReactNode } from "react";
import { ROLE_NAMES } from "@/lib/werewolf/brain";
import type { PlayerView } from "@/lib/werewolf/serializer";
import type { PlayerRole } from "@/lib/werewolf/types";
import { Chick, Sign } from "./Scene";

export interface CardInfo {
  tone?: "bad" | "priv";
  art: ReactNode;
  text: string;
  small?: string;
}

const ROLE_HELP: Record<PlayerRole, string> = {
  WEREWOLF: "Mỗi đêm bầy Sói đánh dấu một người, đêm sau người đó chết. Ban ngày đừng để lộ.",
  SEER: "Mỗi đêm soi một người để biết họ có phải Sói không.",
  BODYGUARD: "Mỗi đêm che cho một người, không che một người hai đêm liền.",
  VILLAGER: "Tìm ra Sói bằng lời nói và lá phiếu.",
};

function chick(view: PlayerView, id: string, dead: boolean, role?: PlayerRole | null) {
  const seat = view.players.findIndex((p) => p.id === id);
  return <Chick seat={seat} mood={view.players[seat]?.mood} dead={dead} role={role} />;
}

export function roleCards(view: PlayerView, meId: string): CardInfo[] {
  if (!view.myRole) return [];
  const pack = view.myRole === "WEREWOLF" ? view.players.filter((p) => p.role === "WEREWOLF" && p.id !== meId) : [];
  return [
    { art: chick(view, meId, false, view.myRole), text: `Vai: ${ROLE_NAMES[view.myRole]}`, small: ROLE_HELP[view.myRole] },
    ...(pack.length ? [{ tone: "priv" as const, art: chick(view, pack[0].id, false, "WEREWOLF"), text: `Cùng bầy: ${pack.map((p) => p.username).join(", ")}`, small: "Ban đêm bạn nhắn riêng được với bầy" }] : []),
    { art: <Sign kind="house" />, text: "Bấm vào một con gà để nói về người đó", small: "Hoặc gõ câu của bạn ở khung chat" },
  ];
}

/** Bản tin sáng: thẻ chung cho cả làng, rồi tới thẻ riêng của từng người. */
export function dawnCards(view: PlayerView, meId: string): CardInfo[] {
  const { news, players, secret } = view;
  if (!news) return [];
  const name = (id?: string | null) => players.find((p) => p.id === id)?.username ?? "";
  const me = players.find((p) => p.id === meId);
  const cards: CardInfo[] = news.deaths.map((id) => ({
    tone: "bad",
    art: chick(view, id, true),
    text: `${name(id)} đã bị Sói giết`,
    small: id === meId ? "Đó là bạn. Giờ bạn xem tiếp như khán giả." : undefined,
  }));
  if (news.saved) cards.push({ art: <Sign kind="shield" />, text: "Có người vừa được cứu khỏi nanh Sói", small: "Không ai biết là ai" });
  else if (!news.deaths.length) cards.push({ art: <Sign kind="moon" />, text: "Đêm qua không ai chết" });
  cards.push({
    art: <Sign kind={news.seer === "hit" ? "eyeHit" : "eye"} />,
    text: { hit: "Tiên Tri đã soi trúng một con Sói!", miss: "Tiên Tri chưa tìm ra Sói", none: "Không có tin từ Tiên Tri" }[news.seer],
    small: news.seer === "hit" ? "Nhưng là ai?" : undefined,
  });
  cards.push({ art: <Sign kind="house" />, text: `Còn ${news.alive} người sống`, small: "Sói vẫn đang ở trong làng" });
  if (!me) return cards;

  const marked = players.find((p) => p.alive && (p.marked || p.id === secret.markedTarget));
  if (marked) {
    cards.push(marked.id === meId
      ? { tone: "priv", art: <Sign kind="mark" />, text: "Bạn đã bị Sói đánh dấu", small: "Đêm mai có thể chết. Chỉ bạn và Sói biết." }
      : { tone: "priv", art: <Sign kind="mark" />, text: `${marked.username} đã bị đánh dấu`, small: "Chỉ người này và Sói biết" });
  }
  if (view.myRole === "SEER" && secret.lastInspect?.round === news.round) {
    const { id } = secret.lastInspect;
    const wolf = players.find((p) => p.id === id)?.role === "WEREWOLF";
    cards.push({ tone: "priv", art: chick(view, id, false, wolf ? "WEREWOLF" : null), text: wolf ? `${name(id)} là Sói!` : `${name(id)} không phải Sói`, small: "Chỉ bạn biết" });
  }
  if (view.myRole === "BODYGUARD" && me.alive && secret.lastGuardTarget) {
    const id = secret.lastGuardTarget;
    cards.push({ tone: "priv", art: <Sign kind="shield" />, text: `Bạn đã che cho ${id === meId ? "chính mình" : name(id)}`, small: "Chỉ bạn biết" });
  }
  return cards;
}

export function lynchCards(view: PlayerView, meId: string): CardInfo[] {
  const { lynch } = view;
  if (!lynch) return [];
  if (!lynch.id) return [{ art: <Sign kind="moon" />, text: lynch.tie ? "Hòa phiếu, không ai bị treo" : "Không đủ phiếu, không ai bị treo" }];
  const name = view.players.find((p) => p.id === lynch.id)?.username;
  return [{ tone: "bad", art: chick(view, lynch.id, true), text: `${name} đã bị treo cổ`, small: lynch.id === meId ? "Đó là bạn. Giờ bạn xem tiếp như khán giả." : undefined }];
}

export function Cards({ kind, title, cards, onNext }: { kind?: "dawn" | "gallows"; title: string; cards: CardInfo[]; onNext?: () => void }) {
  return (
    <div className={`over ${kind ?? ""}`}>
      <div className="big">{title}</div>
      <div className="cards" aria-live="polite">
        {cards.map((card) => (
          <div key={card.text} className={`card ${card.tone ?? ""}`}>
            {card.art}
            {card.text}
            {card.small && <small>{card.small}</small>}
          </div>
        ))}
      </div>
      {onNext && <button onClick={onNext}>Tiếp</button>}
    </div>
  );
}

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

export function GameOver({ view, meId, solo, won, onRematch, onBack }: { view: PlayerView; meId: string; solo: boolean; won: boolean; onRematch: () => void; onBack: () => void }) {
  const bet = view.settings.bet;
  return (
    <div className="over">
      <div className="big">{view.winner === "WEREWOLF" ? "Bầy Sói chiếm được làng" : "Dân làng diệt hết Sói"}</div>
      {view.myRole && <div className="big">{won ? "Bạn thắng!" : "Bạn thua"}</div>}
      <ul>
        {view.players.map((p, seat) => {
          const result = view.results?.[p.id];
          return (
            <li key={p.id}>
              <Chick seat={seat} mood={p.mood} role={p.role} />
              <span>
                <b>{p.username}{p.id === meId && " (bạn)"}</b>
                <small>{p.role && ROLE_NAMES[p.role]}{!p.alive && ", đã chết"}</small>
                {result && <small>{signed(result.elo)} Elo{!!result.eggs && `, ${signed(result.eggs)} 🥚`}</small>}
              </span>
            </li>
          );
        })}
      </ul>
      {solo && <small>Ván chơi với bot không tính Elo và Trứng.</small>}
      {view.nextRoomId && <small>Đã có phòng mới, nhóm bạn đang chờ.</small>}
      <div className="row2">
        <button onClick={onRematch}>
          {solo ? "Chơi ván nữa" : `${view.nextRoomId ? "Vào phòng mới" : "Chơi lại cùng nhóm"}${bet > 0 ? ` (cược ${bet} 🥚)` : ""}`}
        </button>
        <button className="plain" onClick={onBack}>Về trang chính</button>
      </div>
    </div>
  );
}
