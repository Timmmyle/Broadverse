"use client";

import { useEffect, useRef, useState } from "react";
import { Be_Vietnam_Pro, Grenze_Gotisch } from "next/font/google";
import { ArrowLeft, Volume2, VolumeX } from "lucide-react";
import { sound } from "@/lib/sound";
import { ROLE_NAMES } from "@/lib/werewolf/brain";
import { PHASE_DURATIONS, ballotTime, discussionTime, isNightPhase, roomSize, verdictTime } from "@/lib/werewolf/constants";
import type { PlayerLineKey } from "@/lib/werewolf/lines";
import type { PlayerView } from "@/lib/werewolf/serializer";
import type { NightActionType, WerewolfPlayer } from "@/lib/werewolf/types";
import { Lobby } from "./werewolf/Lobby";
import { Cards, GameOver, dawnCards, lynchCards, roleCards } from "./werewolf/Overlay";
import { Chick, Village, seatAt } from "./werewolf/Scene";
import { SidePanel, publicHeat } from "./werewolf/SidePanel";
import { sfx } from "./werewolf/sfx";
import { useWerewolfRoom, type RoomAction, type RoomActionData } from "./werewolf/useWerewolfRoom";
import "./werewolf/werewolf.css";

const textFont = Be_Vietnam_Pro({ weight: ["400", "600", "800"], subsets: ["latin", "vietnamese"], variable: "--ws-text" });
const titleFont = Grenze_Gotisch({ subsets: ["latin", "vietnamese"], variable: "--ws-title" });

interface WerewolfViewProps {
  mode: "BOT" | "FRIEND" | "RANDOM" | "LOCAL";
  details: { roomId?: string; isCreator?: boolean };
  profile: { id: string; username: string; avatarUrl?: string | null };
  onBack: () => void;
  refreshProfile: () => void;
  onChangeRoom?: (roomId: string) => void;
}

type Act = (action: RoomAction, data?: RoomActionData) => Promise<boolean>;

const CALM = ["Cả làng nhắm mắt lại…", "Có tiếng bước chân ngoài bìa rừng…", "Một cánh cửa vừa khẽ mở…", "Ai đó vẫn chưa ngủ…", "Chó trong làng sủa rồi im bặt…", "Gió thổi tắt ngọn đèn cuối làng…"];
const CARD_MS = 1500;

export default function WerewolfView({ mode, details, profile, onBack, refreshProfile, onChangeRoom }: WerewolfViewProps) {
  const solo = mode === "BOT";
  const { view, now, isHost, fatal, notice, won, act, skipWait } = useWerewolfRoom({
    solo, roomId: details.roomId, isCreator: !!details.isCreator, profile, refreshProfile, onChangeRoom,
  });
  const [muted, setMuted] = useState(() => sound.isMuted());

  return (
    <div className={`ws ${textFont.variable} ${titleFont.variable}`}>
      {notice && <div className="toast" role="alert">{notice}</div>}
      {fatal || !view ? (
        <div className="center">
          <Chick seat={0} dead={!!fatal} />
          <p>{fatal || "Đang vào làng…"}</p>
          <button onClick={onBack}>Về trang chính</button>
        </div>
      ) : (
        <Game view={view} now={now} meId={profile.id} solo={solo} roomId={details.roomId} isHost={isHost} won={won} act={act} skipWait={skipWait} onBack={onBack}>
          <div className="corner">
            <button onClick={onBack} aria-label="Rời phòng" title="Rời phòng"><ArrowLeft size={20} /></button>
            <button onClick={() => setMuted(sound.toggleMute())} aria-label={muted ? "Bật tiếng" : "Tắt tiếng"} title={muted ? "Bật tiếng" : "Tắt tiếng"}>
              {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
            </button>
          </div>
        </Game>
      )}
    </div>
  );
}

interface Ask {
  title: string;
  verb: (p: WerewolfPlayer) => string;
  allow: (p: WerewolfPlayer) => boolean;
  send: (targetId: string) => void;
  none?: string;
}

/** Việc người chơi phải chọn lúc này, hoặc null. */
function currentAsk(view: PlayerView, me: WerewolfPlayer | undefined, act: Act): Ask | null {
  if (!me?.alive) return null;
  const { secret, players } = view;
  const other = (p: WerewolfPlayer) => p.alive && p.id !== me.id;
  const night = (type: NightActionType) => (targetId: string) => void act("NIGHT_ACTION", { type, targetId });

  if (view.phase === "DAY_VOTE" && !view.votes[me.id]) {
    return { title: "Bạn treo ai?", verb: (p) => `Treo ${p.username}`, allow: other, none: "Bỏ trắng", send: (targetId) => void act("VOTE", { targetId }) };
  }
  if (!isNightPhase(view.phase)) return null;
  if (view.myRole === "WEREWOLF" && !secret.wolfVotes?.[me.id]) {
    const victim = players.find((p) => p.alive && p.id === secret.markedTarget);
    const allow = (p: WerewolfPlayer) => p.alive && p.role !== "WEREWOLF" && p.id !== victim?.id;
    if (!players.some(allow)) return null;
    return { title: `${victim ? `Đêm nay ${victim.username} bị giết. ` : ""}Đánh dấu ai cho đêm mai?`, verb: (p) => `Đánh dấu ${p.username}`, allow, send: night("MARK") };
  }
  if (view.myRole === "SEER" && !secret.seerTarget) {
    const fresh = players.some((p) => other(p) && !secret.seerInspections?.[p.id]);
    return { title: "Bạn soi ai?", verb: (p) => `Soi ${p.username}`, allow: (p) => other(p) && !(fresh && secret.seerInspections?.[p.id]), send: night("INSPECT") };
  }
  if (view.myRole === "BODYGUARD" && !secret.guardTarget) {
    return { title: "Bạn che cho ai?", verb: (p) => `Che cho ${p.id === me.id ? "mình" : p.username}`, allow: (p) => p.alive && p.id !== secret.lastGuardTarget, send: night("PROTECT") };
  }
  return null;
}

/** Chạy fn khi value đổi, không chạy lúc mới mở màn hình. */
function useOnChange<T>(value: T, fn: (value: T, before: T) => void) {
  const before = useRef(value);
  useEffect(() => {
    if (before.current === value) return;
    fn(value, before.current);
    before.current = value;
  });
}

interface GameProps {
  view: PlayerView;
  now: number;
  meId: string;
  solo: boolean;
  roomId?: string;
  isHost: boolean;
  won: boolean;
  act: Act;
  skipWait: () => void;
  onBack: () => void;
  children: React.ReactNode;
}

function Game({ view, now, meId, solo, roomId, isHost, won, act, skipWait, onBack, children }: GameProps) {
  const { phase, round, players } = view;
  const moment = `${view.status}${phase}${round}`;
  const [picked, setPicked] = useState({ moment: "", id: "" });
  const [menu, setMenu] = useState({ moment: "", id: "" });
  const lastPing = useRef(0);

  const lobby = phase === "LOBBY";
  const finished = view.status === "FINISHED";
  const playing = view.status === "PLAYING";
  const me = players.find((p) => p.id === meId);
  const total = phase === "DAY_DISCUSSION" ? discussionTime(view) : phase === "DAY_RESULT" ? verdictTime(view.lynch?.ballots.length ?? 0) + 5000 : phase === "LOBBY" ? 0 : PHASE_DURATIONS[phase];
  const left = Math.max(0, view.phaseEndsAt - now);
  const elapsed = Math.max(0, total - left);
  const seconds = Math.ceil(left / 1000);
  const talking = playing && phase === "DAY_DISCUSSION";
  const voting = playing && phase === "DAY_VOTE";
  const night = playing && (isNightPhase(phase) || phase === "ROLE_REVEAL");

  // Mở từng lá phiếu rồi mới công bố ai bị treo
  const ballots = view.lynch?.ballots ?? [];
  const counting = playing && phase === "DAY_RESULT";
  const ballotsShown = counting ? Math.min(ballots.length, Math.floor(elapsed / ballotTime(ballots.length))) : ballots.length;
  const verdict = counting && elapsed > verdictTime(ballots.length);
  const secretDeath = counting && !verdict ? view.lynch?.id : null;
  const isAlive = (p: WerewolfPlayer) => p.alive || p.id === secretDeath;
  const roleOf = (p: WerewolfPlayer) => (secretDeath === meId && p.id !== meId ? null : p.role);
  const myTurnToTalk = talking && !!me?.alive;

  const shownAll = view.chat.filter((m) => m.timestamp <= now);
  const typing = talking ? view.chat.find((m) => m.timestamp > now)?.senderId : undefined;
  // Bầy Sói nói riêng với nhau ban đêm
  const packChat = (view.secret.wolfChat ?? []).filter((m) => m.timestamp <= now);
  const packNight = playing && isNightPhase(phase) && view.myRole === "WEREWOLF" && !!me?.alive && players.filter((p) => p.alive && p.role === "WEREWOLF").length > 1;
  const today = shownAll.filter((m) => m.round === round);
  const last = talking ? today.at(-1) : undefined;
  const lastAge = last ? now - last.timestamp : Infinity;
  const heat = publicHeat(view, shownAll, phase !== "DAY_RESULT" || verdict);

  // Câu gần nhất nhắm vào mình mà mình chưa trả lời
  const toMe = today.slice(today.findLastIndex((m) => m.senderId === meId) + 1).findLast((m) => m.to === meId && (m.tone === "ask" || m.tone === "accuse"));
  const accuser = toMe && players.find((p) => p.id === toMe.senderId && p.alive);

  const ask = playing ? currentAsk(view, me, act) : null;
  const sel = ask && picked.moment === moment ? players.find((p) => p.id === picked.id && ask.allow(p)) : undefined;
  const menuFor = myTurnToTalk && menu.moment === moment ? players.find((p) => p.id === menu.id && p.alive) : undefined;
  const closeMenu = () => setMenu({ moment: "", id: "" });

  const allCards = !playing ? [] : phase === "ROLE_REVEAL" ? roleCards(view, meId) : phase === "NIGHT_RESULT" ? dawnCards(view, meId) : verdict ? lynchCards(view, meId) : [];
  const cards = phase === "DAY_RESULT" ? allCards : allCards.slice(0, Math.max(0, Math.floor((elapsed - 600) / CARD_MS) + 1));

  const tally: Record<string, number> = {};
  if (counting && !verdict) for (const { to } of ballots.slice(0, ballotsShown)) if (to) tally[to] = (tally[to] ?? 0) + 1;
  if (packNight) for (const to of Object.values(view.secret.wolfVotes ?? {})) tally[to] = (tally[to] ?? 0) + 1;

  // Bot chờ khi mình đang gõ hoặc đang chọn câu
  const ping = () => {
    if (Date.now() - lastPing.current < 2500) return;
    lastPing.current = Date.now();
    void act("TYPING");
  };
  const menuOpen = !!menuFor;
  const pingRef = useRef(ping);
  useEffect(() => { pingRef.current = ping; });
  useEffect(() => {
    if (!menuOpen) return;
    pingRef.current();
    const timer = setInterval(() => pingRef.current(), 2600);
    return () => clearInterval(timer);
  }, [menuOpen]);

  // Âm thanh
  useOnChange(moment, () => {
    if (finished) { if (won) sound.playWin(); else sfx.howl(); }
    else if (isNightPhase(phase)) sfx.howl();
    else if (phase === "NIGHT_RESULT") sfx.bell();
  });
  useOnChange(packChat.length, (count, before) => { if (count > before) sfx.pop(); });
  useOnChange(last?.id, () => { if (last) { sfx.pop(); if (last.hot) sfx.stab(); } });
  useOnChange(cards.length, (count, before) => { if (count > before) { if (verdict) sfx.drop(); else if (cards[count - 1].tone === "bad") sfx.stab(); else sfx.pop(); } });
  useOnChange(ballotsShown, (count) => { if (counting && count > 0) sfx.vote(); });
  useOnChange(seconds, () => { if ((talking || voting) && seconds <= 10 && seconds > 0) sfx.beat(); });

  const pressChick = (p: WerewolfPlayer) => {
    if (ask) { if (ask.allow(p)) setPicked({ moment, id: p.id }); return; }
    if (myTurnToTalk && p.alive) setMenu(menuFor?.id === p.id ? { moment: "", id: "" } : { moment, id: p.id });
  };
  const speak = (key: PlayerLineKey, targetId?: string) => { closeMenu(); void act("CHAT", { key, targetId }); };

  const name = (id?: string | null) => players.find((p) => p.id === id)?.username ?? "";
  const clock = `còn ${seconds} giây`;
  const [heading, sub] = lobby ? ["Ngôi làng", "Chờ mọi người vào"]
    : finished ? ["Hết ván", view.winner === "WEREWOLF" ? "Sói thắng" : "Dân thắng"]
    : phase === "ROLE_REVEAL" ? ["Đêm 1", "Xem vai của bạn"]
    : night ? [`Đêm ${round}`, `Cả làng đi ngủ, ${clock}`]
    : phase === "NIGHT_RESULT" ? [`Ngày ${round}`, "Bình minh"]
    : talking ? [`Ngày ${round}`, `Thảo luận, ${clock}`]
    : voting ? [`Ngày ${round}`, `Bỏ phiếu, ${clock}`]
    : [`Ngày ${round}`, "Mở phiếu"];

  let caption: { who?: string; text: string; hot?: boolean } | null = null;
  if (ask || menuFor) caption = null;
  else if (last && lastAge < 6000) caption = { who: last.senderName, text: last.text, hot: last.hot };
  else if (night) caption = { text: CALM[Math.floor(elapsed / 3000) % CALM.length] };
  else if (voting) caption = { text: me?.alive ? "Bạn đã bỏ phiếu. Chờ mọi người…" : "Cả làng đang bỏ phiếu…", hot: true };
  else if (counting && !verdict) {
    const ballot = ballots[ballotsShown - 1];
    caption = { text: !ballot ? "Mở phiếu. Ai sẽ bị treo cổ?" : ballot.to ? `${name(ballot.from)} chọn ${name(ballot.to)}` : `${name(ballot.from)} bỏ phiếu trắng`, hot: true };
  }

  const links = counting && !verdict ? ballots.slice(0, ballotsShown).map((b) => ({ ...b, color: "#ff3b50" }))
    : last?.to && lastAge < 6000 ? [{ from: last.senderId, to: last.to, color: last.hot ? "#ff3b50" : "#f3e8d2" }] : [];
  const tense = (talking && left < 14000) || voting || (counting && !verdict);
  const seats = lobby ? roomSize(view) : players.length;
  const empty = seats - players.length;

  return (
    <main>
      <section
        className={`stage ${night ? "" : "day"} ${tense ? "tense" : ""} ${seats > 6 ? "crowd" : ""}`}
        aria-label="Ngôi làng"
        onClick={(e) => { if (menuFor && !(e.target as Element).closest(".menu,.p")) closeMenu(); }}
      >
        <Village />
        <Links links={links} players={players} />
        <div className="phase"><div className="big">{heading}</div><p>{sub}</p></div>
        {children}

        {players.map((p, seat) => {
          const [x, y] = seatAt(seat, seats);
          const alive = isAlive(p);
          const role = roleOf(p);
          const classes = [
            "p", !alive && "dead", typing === p.id && "talk", p.id === meId && "me", ask?.allow(p) && "can", sel?.id === p.id && "sel",
            alive && !finished && (p.marked || p.id === view.secret.markedTarget) && secretDeath !== meId && "marked",
            last?.to === p.id && last.hot && lastAge < 1200 && "hit",
          ].filter(Boolean).join(" ");
          return (
            <button key={p.id} className={classes} style={{ left: `${x}%`, top: `${y}%` }} onClick={() => pressChick(p)}
              aria-label={ask ? `Chọn ${p.username}` : myTurnToTalk ? `Nói về ${p.username}` : p.username}>
              <Chick seat={seat} mood={p.mood} dead={!alive} role={role} />
              <b>{p.username}</b>
              {role && <i className={role === "WEREWOLF" ? "w" : ""}>{ROLE_NAMES[role]}</i>}
              {lobby ? <i className={p.ready ? "" : "bot"}>{p.ready ? "Sẵn sàng" : "Chưa sẵn sàng"}</i> : p.isBot && !role && <i className="bot">Bot</i>}
              {!lobby && <div className="sus"><u style={{ width: `${heat[p.id]}%` }} /></div>}
              {tally[p.id] && <span key={tally[p.id]} className="votes">{tally[p.id]}</span>}
              {typing === p.id && <span className="dots"><s /><s /><s /></span>}
            </button>
          );
        })}
        {Array.from({ length: empty }, (_, i) => {
          const [x, y] = seatAt(players.length + i, seats);
          return <div key={i} className="p empty" style={{ left: `${x}%`, top: `${y}%` }}><Chick seat={players.length + i} /><b>Trống</b></div>;
        })}

        <div className={`say ${caption ? "" : "off"} ${caption?.hot ? "hot" : ""}`}>{caption?.who && <small>{caption.who}</small>}{caption?.text}</div>
        {talking && <div className="bar" style={{ width: `${Math.min(100, (elapsed / total) * 100)}%` }} />}

        {ask && (
          <div className="ask">
            <p>{ask.title}</p>
            <small>{!sel && "Bấm vào một con gà. "}Còn {seconds} giây</small>
            <div className="b">
              <button className="ok" disabled={!sel} onClick={() => sel && ask.send(sel.id)}>{sel ? ask.verb(sel) : "Chưa chọn ai"}</button>
              {ask.none && <button onClick={() => ask.send("ABSTAIN")}>{ask.none}</button>}
            </div>
          </div>
        )}

        {menuFor && <LineMenu target={menuFor} self={menuFor.id === meId} view={view} speak={speak} close={closeMenu} />}

        {playing && phase === "ROLE_REVEAL" && <Cards title={`Bạn là ${me?.username ?? "khán giả"}`} cards={cards} onNext={solo ? skipWait : undefined} />}
        {playing && phase === "NIGHT_RESULT" && <Cards kind="dawn" title={`Bình minh ngày ${round}`} cards={cards} onNext={solo ? skipWait : undefined} />}
        {verdict && <Cards kind="gallows" title="Làng đã chọn…" cards={cards} onNext={solo ? skipWait : undefined} />}
        {finished && <GameOver view={view} meId={meId} solo={solo} won={won} onRematch={() => void act("REMATCH")} onBack={onBack} />}
      </section>

      <aside>
        {lobby ? <Lobby view={view} roomId={roomId} meId={meId} isHost={isHost} solo={solo} act={act} /> : (
          <>
            <SidePanel view={view} meId={meId} messages={shownAll} heat={heat} ballotsShown={ballotsShown}
              hideLogs={(counting && !verdict) || (playing && phase === "NIGHT_RESULT" && cards.length < allCards.length)} />
            {playing && me && (
              <Composer view={view} me={me} dead={!isAlive(me)} talking={talking} pack={packNight} accuser={accuser} asked={toMe?.tone === "ask"} solo={solo} act={act} speak={speak} ping={ping} skipWait={skipWait} />
            )}
          </>
        )}
      </aside>
    </main>
  );
}

/** Mũi tên từ người nói tới người bị nhắc. */
function Links({ links, players }: { links: { from: string; to: string | null; color: string }[]; players: WerewolfPlayer[] }) {
  const box = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState([0, 0]);
  useEffect(() => {
    const watcher = new ResizeObserver(([entry]) => setSize([entry.contentRect.width, entry.contentRect.height]));
    watcher.observe(box.current!);
    return () => watcher.disconnect();
  }, []);
  const point = (id: string) => {
    const [x, y] = seatAt(players.findIndex((p) => p.id === id), Math.max(4, players.length));
    return [(x * size[0]) / 100, (y * size[1]) / 100];
  };
  return (
    <svg ref={box} className="links" aria-hidden="true">
      {links.map(({ from, to, color }) => {
        if (!to) return null;
        const [x1, y1] = point(from);
        const [tx, ty] = point(to);
        const x2 = x1 + (tx - x1) * 0.82;
        const y2 = y1 + (ty - y1) * 0.82;
        const a = Math.atan2(ty - y1, tx - x1);
        return (
          <g key={from + to} stroke={color} fill={color}>
            <path d={`M${x1} ${y1}L${x2} ${y2}`} strokeWidth="4" strokeDasharray="2 9" strokeLinecap="round" fill="none" />
            <path d={`M${x2 + 8 * Math.cos(a)} ${y2 + 8 * Math.sin(a)}L${x2 - 9 * Math.sin(a)} ${y2 + 9 * Math.cos(a)}L${x2 + 9 * Math.sin(a)} ${y2 - 9 * Math.cos(a)}Z`} />
          </g>
        );
      })}
    </svg>
  );
}

/** Bấm vào một con gà: các câu để nói về người đó. */
function LineMenu({ target, self, view, speak, close }: { target: WerewolfPlayer; self: boolean; view: PlayerView; speak: (key: PlayerLineKey, targetId?: string) => void; close: () => void }) {
  const name = target.username;
  const lines: [PlayerLineKey, string, boolean?][] = self
    ? [["deny", "Không phải tôi!"], ["mark", "Tôi bị đánh dấu!"], ["claim", `Tôi là ${ROLE_NAMES[view.claimRole ?? "VILLAGER"]}`], ["unsure", "Tôi chưa chắc"]]
    : [["accuse", `Tôi nghi ${name}`], ["trust", `Tôi tin ${name}`], ["ask", "Sao im vậy?"], ["askWho", "Bạn nghi ai?"], ["call", `Treo ${name} đi!`, true],
      ...(view.claimRole === "SEER" ? [["seer", "Tôi soi rồi: là Sói!"], ["seerClear", "Tôi soi rồi: không phải Sói"]] as [PlayerLineKey, string][] : [])];
  const [x, y] = seatAt(view.players.indexOf(target), Math.max(4, view.players.length));
  const height = 76 + Math.ceil((lines.length + (self ? 0 : 1)) / 2) * 54;
  return (
    <div className="menu" role="dialog" aria-label="Chọn câu nói" style={{
      left: `clamp(8px, calc(${x}% ${x < 50 ? "+ 44px" : "- 356px"}), calc(100% - 320px))`,
      top: `max(var(--menu-top, 8px), min(calc(${y}% - ${height / 2}px), calc(100% - ${height + 8}px)))`,
    }}>
      <header><span>{self ? "Nói về bản thân" : `Nói về ${name}`}</span><button className="x" aria-label="Đóng" onClick={close}>×</button></header>
      <div className="g">
        {lines.map(([key, text, wide]) => <button key={key} className={wide ? "wide" : ""} onClick={() => speak(key, self ? undefined : target.id)}>{text}</button>)}
      </div>
    </div>
  );
}

interface ComposerProps {
  view: PlayerView;
  me: WerewolfPlayer;
  dead: boolean;
  talking: boolean;
  pack: boolean; // đang đêm, nói riêng với bầy Sói
  accuser?: WerewolfPlayer;
  asked: boolean;
  solo: boolean;
  act: Act;
  speak: (key: PlayerLineKey, targetId?: string) => void;
  ping: () => void;
  skipWait: () => void;
}

function Composer({ view, me, dead, talking, pack, accuser, asked, solo, act, speak, ping, skipWait }: ComposerProps) {
  const [text, setText] = useState("");
  const humans = view.players.filter((p) => p.alive && !p.isBot).length;
  const skips = view.skipTalk ?? [];
  const canType = dead ? !solo : talking || pack;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const line = text.trim();
    if (!line) return;
    setText("");
    if (!(await act("CHAT", { text: line }))) setText((current) => current || line);
  };

  const hint = dead ? (solo ? "Bạn đã chết. Xem làng chơi tiếp nhé." : "Bạn đã chết. Chỉ những người đã chết đọc được lời bạn.")
    : pack ? "Chỉ bầy Sói đọc được lời bạn lúc này."
    : !talking ? "Chưa tới giờ nói chuyện."
    : !accuser ? "Bấm vào một con gà để nói về người đó."
    : asked ? `${accuser.username} đang hỏi bạn.` : `${accuser.username} đang nghi bạn!`;

  return (
    <div className="composer">
      <p className={`hint ${talking && !dead && accuser ? "pin" : ""}`} aria-live="polite">{hint}</p>
      {dead ? solo && <div className="q"><button onClick={skipWait}>Qua nhanh</button></div> : (
        <div className="q">
          <button disabled={!talking} onClick={() => speak("deny")}>Không phải tôi!</button>
          <button disabled={!talking} onClick={() => speak("mark")}>Tôi bị đánh dấu!</button>
          {accuser && !asked
            ? <button disabled={!talking} onClick={() => speak("counter", accuser.id)}>{accuser.username} mới đáng nghi!</button>
            : <button disabled={!talking} onClick={() => speak("unsure")}>Tôi chưa chắc</button>}
          <button disabled={!talking || skips.includes(me.id)} onClick={() => void act("SKIP_TALK")}>
            Bỏ phiếu luôn{humans > 1 && ` (${skips.length}/${humans})`}
          </button>
        </div>
      )}
      {!(dead && solo) && (
        <form className="talk" onSubmit={submit}>
          <input maxLength={200} autoComplete="off" aria-label="Nhập câu chat" placeholder={dead ? "Nói với những người đã chết…" : pack ? "Nói riêng với bầy Sói…" : "Hoặc gõ câu của bạn…"}
            value={text} disabled={!canType} onChange={(e) => { setText(e.target.value); if (talking && !dead && e.target.value.trim()) ping(); }} />
          <button disabled={!canType}>Gửi</button>
        </form>
      )}
    </div>
  );
}
