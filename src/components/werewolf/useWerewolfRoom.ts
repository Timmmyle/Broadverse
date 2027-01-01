"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { rememberLobby } from "@/lib/lobbyRoom";
import { botsCanTalk, createBot, followPack, holdBots, humanSpeaks, isPackNight, packSpeaks } from "@/lib/werewolf/brain";
import { DEFAULT_SIZE, roomSize } from "@/lib/werewolf/constants";
import { completePhaseActions, initializeGame, moveToNextPhase, tickBots } from "@/lib/werewolf/engine";
import type { PlayerLineKey } from "@/lib/werewolf/lines";
import { serializeStateForPlayer, type PlayerView } from "@/lib/werewolf/serializer";
import type { GameSettings, NightActionType, WerewolfPlayer, WerewolfState } from "@/lib/werewolf/types";
import { understand } from "@/lib/werewolf/understand";

export interface RoomActionData {
  type?: NightActionType;
  targetId?: string;
  key?: PlayerLineKey;
  text?: string;
  discussionMs?: number;
  size?: number;
}
export type RoomAction = "READY" | "SETTINGS" | "START" | "NIGHT_ACTION" | "CHAT" | "VOTE" | "TYPING" | "SKIP_TALK" | "REMATCH";

interface Profile {
  id: string;
  username: string;
  avatarUrl?: string | null;
}

interface Options {
  solo: boolean;
  roomId?: string;
  isCreator: boolean;
  profile: Profile;
  refreshProfile: () => void;
  onChangeRoom?: (roomId: string) => void;
}

function soloLobby(profile: Profile): WerewolfState {
  const me: WerewolfPlayer = { id: profile.id, username: profile.username, avatar: profile.avatarUrl || "avatar_chicken.png", isBot: false, alive: true, ready: true, marked: false };
  return {
    version: 1, status: "WAITING", phase: "LOBBY", round: 0, phaseEndsAt: 0, winner: null, players: [me], votes: {}, chat: [], logs: [],
    secret: { roles: {}, markedTarget: null, guardTarget: null, lastGuardTarget: null },
    settings: { bet: 0, mode: "BOT", size: DEFAULT_SIZE },
  };
}

function soloGame(me: WerewolfPlayer, settings: GameSettings): WerewolfState {
  const players = [me];
  const size = settings.size ?? DEFAULT_SIZE;
  while (players.length < size) players.push(createBot(players));
  return initializeGame(players, settings);
}

/** Chơi một mình: máy của người chơi tự chạy luật, cùng bộ luật với máy chủ. */
function playSolo(state: WerewolfState, meId: string, action: RoomAction | "NEXT", data: RoomActionData): WerewolfState {
  const me = state.players.find((p) => p.id === meId)!;
  if (action === "REMATCH") return soloGame({ ...me, alive: true, marked: false }, state.settings);
  if (state.status === "WAITING") {
    if (action === "SETTINGS") return { ...state, settings: { ...state.settings, ...data } };
    return action === "START" ? soloGame(me, { ...state.settings, size: roomSize(state) }) : state;
  }
  if (state.status !== "PLAYING") return state;
  const next = structuredClone(state);
  const finish = () => moveToNextPhase(completePhaseActions(next));

  if (action === "NEXT") return finish();
  if (!me.alive) return state;
  if (action === "NIGHT_ACTION") {
    const role = next.secret.roles[meId];
    if (role === "WEREWOLF") {
      next.secret.wolfVotes = { ...next.secret.wolfVotes, [meId]: data.targetId! };
      followPack(next, data.targetId!);
    }
    else if (role === "SEER") next.secret.seerTarget = data.targetId;
    else if (role === "BODYGUARD") next.secret.guardTarget = data.targetId!;
    return finish();
  }
  if (action === "VOTE" && next.phase === "DAY_VOTE") {
    next.votes[meId] = data.targetId!;
    return finish();
  }
  if (action === "CHAT" && data.text && isPackNight(next, meId)) {
    packSpeaks(next, meId, data.text);
    return next;
  }
  if (next.phase !== "DAY_DISCUSSION") return state;
  if (action === "SKIP_TALK") return finish();
  if (action === "TYPING") holdBots(next);
  if (action === "CHAT") {
    if (data.key) humanSpeaks(next, meId, data.key, { targetId: data.targetId });
    else if (data.text) {
      const meaning = understand(data.text, meId, next.players);
      humanSpeaks(next, meId, meaning.key, { ...meaning, text: data.text });
    }
  }
  return next;
}

export function useWerewolfRoom({ solo, roomId, isCreator, profile, refreshProfile, onChangeRoom }: Options) {
  const meId = profile.id;
  const [soloState, setSoloState] = useState<WerewolfState | null>(() => (solo ? soloLobby(profile) : null));
  const [onlineView, setOnlineView] = useState<PlayerView | null>(null);
  const [isHost, setIsHost] = useState(isCreator);
  const [offset, setOffset] = useState(0); // giờ máy chủ trừ giờ máy này
  const [now, setNow] = useState(() => Date.now());
  const [fatal, setFatal] = useState("");
  const [notice, setNotice] = useState("");
  const sent = useRef(0);
  const applied = useRef(0);

  const view = useMemo(() => (soloState ? serializeStateForPlayer(soloState, meId) : onlineView), [soloState, onlineView, meId]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now() + offset), 250);
    return () => clearInterval(timer);
  }, [offset]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  const call = useCallback(async (action: RoomAction | "GET_ROOM", data: RoomActionData = {}) => {
    const order = ++sent.current;
    try {
      const res = await fetch("/api/match/werewolf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, roomId, data }),
      });
      const body = await res.json();
      if (!res.ok) {
        if (action === "GET_ROOM" && [403, 404, 410].includes(res.status)) setFatal(body.error);
        else if (action !== "TYPING" && action !== "GET_ROOM") setNotice(body.error || "Không thực hiện được, thử lại nhé");
        return false;
      }
      // Câu trả lời về trễ không được đè lên trạng thái mới hơn
      if (body.room && order > applied.current) {
        applied.current = order;
        setOnlineView(JSON.parse(body.room.board));
        setIsHost(body.room.playerXId === meId);
        if (body.now) setOffset(body.now - Date.now());
      }
      if (body.nextRoomId) onChangeRoom?.(body.nextRoomId);
      return true;
    } catch {
      if (action !== "TYPING") setNotice("Mất kết nối, đang thử lại");
      return false;
    }
  }, [roomId, meId, onChangeRoom]);

  const act = useCallback(async (action: RoomAction, data: RoomActionData = {}) => {
    if (!solo) return call(action, data);
    setSoloState((state) => state && playSolo(state, meId, action, data));
    return true;
  }, [solo, call, meId]);

  /** Bấm "Tiếp" ở màn thông báo: chơi một mình thì sang luôn, chơi chung thì phải chờ mọi người. */
  const skipWait = useCallback(() => {
    if (solo) setSoloState((state) => state && playSolo(state, meId, "NEXT", {}));
  }, [solo, meId]);

  // Chơi một mình: tự chạy giờ và cho bot nói
  useEffect(() => {
    if (!solo) return;
    const timer = setInterval(() => setSoloState((state) => {
      if (!state || state.status !== "PLAYING") return state;
      if (Date.now() >= state.phaseEndsAt) return playSolo(state, meId, "NEXT", {});
      return botsCanTalk(state) ? tickBots(state) : state;
    }), 400);
    return () => clearInterval(timer);
  }, [solo, meId]);

  // Chơi chung: hỏi máy chủ mỗi 2 giây
  useEffect(() => {
    if (solo || !roomId) return;
    const first = setTimeout(() => void call("GET_ROOM"), 0);
    const timer = setInterval(() => void call("GET_ROOM"), 2000);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, [solo, roomId, call]);

  // ...và hỏi ngay khi hết giờ của một giai đoạn
  const endsAt = !solo && view?.status === "PLAYING" ? view.phaseEndsAt : 0;
  useEffect(() => {
    if (!endsAt) return;
    const timer = setTimeout(() => void call("GET_ROOM"), Math.max(0, endsAt - Date.now() - offset) + 150);
    return () => clearTimeout(timer);
  }, [endsAt, offset, call]);

  // Nhớ phòng chờ để tải lại trang vẫn ở đúng phòng; rời đi hoặc vào trận thì quên
  const inLobby = !solo && view?.phase === "LOBBY" && view.players.some((p) => p.id === meId);
  useEffect(() => {
    if (!inLobby || !roomId) return;
    rememberLobby(roomId);
    return () => rememberLobby(null);
  }, [inLobby, roomId]);

  // Hết ván: ghi nhiệm vụ cho ván chơi một mình, cập nhật Trứng và hạng
  const finished = view?.status === "FINISHED";
  const won = finished && (view.myRole === "WEREWOLF") === (view.winner === "WEREWOLF");
  const refresh = useRef(refreshProfile);
  useEffect(() => { refresh.current = refreshProfile; }, [refreshProfile]);
  useEffect(() => {
    if (!finished) return;
    if (!solo) { refresh.current(); return; }
    fetch("/api/match/bot-end", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ outcome: won ? "WIN" : "LOSE", gameType: "WEREWOLF" }),
    }).then(() => refresh.current()).catch(() => {});
  }, [finished, solo, won]);

  return { view, now, isHost, fatal, notice, won, act, skipWait };
}
