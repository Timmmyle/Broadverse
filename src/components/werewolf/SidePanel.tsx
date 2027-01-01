"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ROLE_NAMES } from "@/lib/werewolf/brain";
import type { PlayerView } from "@/lib/werewolf/serializer";
import type { ChatMessage, WerewolfPlayer } from "@/lib/werewolf/types";
import { Chick } from "./Scene";

/** Mức bị nghi, chỉ tính từ những gì cả làng đều thấy: lời tố, lời bênh và lá phiếu hôm trước. */
export function publicHeat(view: PlayerView, messages: ChatMessage[], showVotes: boolean): Record<string, number> {
  const stance = new Map<string, number>();
  for (const m of messages) {
    if (!m.to || m.round !== view.round) continue;
    if (m.tone === "accuse") stance.set(`${m.senderId}>${m.to}`, m.hot ? 24 : 17);
    if (m.tone === "trust") stance.set(`${m.senderId}>${m.to}`, -12);
  }
  const heat = Object.fromEntries(view.players.map((p) => [p.id, 15]));
  for (const [pair, value] of stance) heat[pair.split(">")[1]] += value;
  if (showVotes) for (const { to } of view.lynch?.ballots ?? []) if (to) heat[to] += 8;
  for (const id in heat) heat[id] = Math.max(4, Math.min(96, heat[id]));
  return heat;
}

interface Props {
  view: PlayerView;
  meId: string;
  messages: ChatMessage[]; // đã tới lúc hiện
  heat: Record<string, number>;
  ballotsShown: number;
  hideLogs: boolean; // đang mở phiếu hoặc lật thẻ thì chưa ghi kết quả
}

type Entry = { key: string; head?: string; note?: string; message?: ChatMessage; ghost?: boolean; pack?: boolean };

export function SidePanel({ view, meId, messages, heat, ballotsShown, hideLogs }: Props) {
  const [tab, setTab] = useState<"chat" | "sus" | "log">("chat");
  const pane = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const player = (id?: string | null) => view.players.find((p) => p.id === id);

  const entries = useMemo(() => {
    const name = (id?: string | null) => view.players.find((p) => p.id === id)?.username ?? "";
    const list: Entry[] = [];
    const lynchRound = view.phase === "DAY_RESULT" ? view.round : view.round - 1;
    const ballots = (view.lynch?.ballots ?? []).slice(0, ballotsShown).map(({ from, to }): Entry => ({ key: `vote${lynchRound}${from}`, note: `${name(from)} → ${to ? name(to) : "phiếu trắng"}` }));
    const all = [...messages.map((message) => ({ message, ghost: false, pack: false })), ...(view.deadChat ?? []).map((message) => ({ message, ghost: true, pack: false })), ...(view.secret.wolfChat ?? []).map((message) => ({ message, ghost: false, pack: true }))]
      .sort((a, b) => a.message.timestamp - b.message.timestamp);
    let round = 0;
    let votesDone = false;
    for (const { message, ghost, pack } of all) {
      // Phiếu hôm trước nằm trước mọi lời của đêm và ngày sau
      if (!ghost && message.round && round && round <= lynchRound && message.round > lynchRound && !votesDone) { list.push(...ballots); votesDone = true; }
      if (!ghost && !pack && message.round && message.round !== round) {
        round = message.round;
        list.push({ key: `day${round}`, head: `Ngày ${round}` });
      }
      list.push({ key: message.id, message, ghost, pack });
    }
    if (!votesDone) list.push(...ballots);
    return list;
  }, [view, messages, ballotsShown]);

  const size = entries.length + view.logs.length; // có gì mới thì cuộn xuống
  useEffect(() => {
    const el = pane.current;
    if (el && atEnd.current && tab !== "sus") el.scrollTop = el.scrollHeight;
  }, [size, tab]);

  const logs = hideLogs ? view.logs.slice(0, view.phase === "DAY_RESULT" ? -1 : view.logs.findLastIndex((l) => l.startsWith("---")) + 1) : view.logs;
  const secrets = secretNotes(view, meId);
  const target = (p: WerewolfPlayer) => player(messages.findLast((m) => m.senderId === p.id && m.round === view.round && m.tone === "accuse" && m.to)?.to);

  return (
    <>
      <nav role="tablist">
        {([["chat", "Trò chuyện"], ["sus", "Ai bị nghi"], ["log", "Diễn biến"]] as const).map(([key, label]) => (
          <button key={key} role="tab" aria-selected={tab === key} onClick={() => { atEnd.current = true; setTab(key); }}>{label}</button>
        ))}
      </nav>
      <div className="pane" ref={pane} role="tabpanel" onScroll={(e) => { const el = e.currentTarget; atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 90; }}>
        {tab === "chat" && !entries.length && <p className="note">Trời sáng thì cả làng bắt đầu nói chuyện.</p>}
        {tab === "chat" && entries.map(({ key, head, note, message, ghost, pack }) => {
          if (!message) return <p key={key} className={head ? "dayhead" : "note"}>{head ?? note}</p>;
          const sender = player(message.senderId);
          const mine = message.senderId === meId;
          return (
            <div key={key} className={`m ${message.hot ? "hot" : ""} ${ghost ? "ghost" : ""} ${pack ? "pack" : ""} ${mine ? "mine" : message.to === meId ? "tome" : ""}`}>
              <Chick seat={view.players.findIndex((p) => p.id === message.senderId)} mood={sender?.mood} role={hideLogs && !mine ? null : sender?.role} />
              <div>
                <b>{message.senderName}{mine && " (bạn)"} {sender?.isBot && <em>Bot</em>}{ghost && <em> Người đã chết</em>}{pack && <em className="w"> Riêng bầy Sói</em>}</b>
                <p>{message.text}</p>
              </div>
            </div>
          );
        })}
        {tab === "sus" && (
          <>
            <p className="note">Tính từ lời tố, lời bênh và lá phiếu mà cả làng đều thấy.</p>
            {view.players.map((p, seat) => ({ p, seat })).filter(({ p }) => p.alive).sort((a, b) => heat[b.p.id] - heat[a.p.id]).map(({ p, seat }) => (
              <div key={p.id} className="row">
                <Chick seat={seat} mood={p.mood} role={p.role} />
                <div><b>{p.username}</b> <span>{target(p) ? `đang nghi ${target(p)!.username}` : "chưa nói nghi ai"}</span></div>
                <em>{heat[p.id]}%</em>
                <div className="t"><u style={{ width: `${heat[p.id]}%` }} /></div>
              </div>
            ))}
          </>
        )}
        {tab === "log" && (
          <>
            {logs.map((log, i) => log.startsWith("---")
              ? <p key={i} className="dayhead">{log.replace(/^-+ ?| ?-+$/g, "")}</p>
              : <p key={i} className={`note ${/bị Sói giết|bị treo cổ với/.test(log) ? "bad" : ""}`}>{log}</p>)}
            {!hideLogs && secrets.map((text) => <p key={text} className="note secret">Bí mật: {text}</p>)}
          </>
        )}
      </div>
    </>
  );
}

function secretNotes(view: PlayerView, meId: string): string[] {
  const { players, secret, myRole } = view;
  if (!myRole || view.status !== "PLAYING") return [];
  const notes = [`bạn là ${ROLE_NAMES[myRole]}`];
  if (myRole === "SEER") {
    for (const p of players) if (secret.seerInspections?.[p.id]) notes.push(`${p.username} ${p.role === "WEREWOLF" ? "là Sói" : "không phải Sói"}`);
  }
  const marked = players.find((p) => p.alive && p.marked);
  if (marked) notes.push(marked.id === meId ? "bạn đang bị Sói đánh dấu" : `${marked.username} đang bị đánh dấu`);
  return notes;
}
