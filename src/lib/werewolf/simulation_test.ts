import { completePhaseActions, initializeGame, moveToNextPhase, tickBots } from "./engine";
import { createBot, humanSpeaks, isPackNight, packSpeaks, TYPING_MS } from "./brain";
import { PLAYER_LINES, TARGET_LINES, type PlayerLineKey } from "./lines";
import { ROOM_SIZES, discussionTime, isNightPhase } from "./constants";
import { calculateRewards } from "./reward";
import { serializeStateForPlayer } from "./serializer";
import type { WerewolfPlayer, WerewolfState } from "./types";

/**
 * Chạy: npx esbuild src/lib/werewolf/simulation_test.ts --bundle --platform=node | node - [số ván] [số người, bỏ trống = mọi cỡ phòng]
 * Cho bot đấu với nhau, rồi đấu với một người chơi bấm bừa, và kiểm tra dấu của Sói không lộ.
 */
const GAMES = Number(process.argv[2]) || 1000;
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
const fail = (message: string): never => { throw new Error(message); };
const stats = { lines: 0, days: 0, said: 0, answered: 0, rounds: 0 };

function checkSecrets(state: WerewolfState) {
  for (const p of state.players) {
    const view = serializeStateForPlayer(state, p.id);
    const text = JSON.stringify(view);
    if (/"brain"|"claims"|"sus"|"pack"/.test(text)) fail("Lộ bộ nhớ bot");
    if (!p.alive || state.status === "FINISHED" || state.secret.roles[p.id] === "WEREWOLF") continue;
    if (view.secret.wolfVotes || view.secret.wolfChat) fail("Lộ chuyện riêng của bầy Sói");
    if (view.secret.markedTarget) fail("Lộ mục tiêu của Sói");
    if (view.players.some((q) => q.marked && q.id !== p.id)) fail("Lộ dấu của Sói");
    if (state.phase === "DAY_VOTE" && Object.keys(view.votes).some((id) => id !== p.id)) fail("Lộ phiếu trước khi mở");
  }
}

function humanActs(state: WerewolfState, me: WerewolfPlayer, now: number) {
  const others = state.players.filter((p) => p.alive && p.id !== me.id);
  const key = pick([...(Object.keys(PLAYER_LINES) as PlayerLineKey[]), "chat" as const]);
  const targeted = key !== "chat" && TARGET_LINES.includes(key);
  humanSpeaks(state, me.id, key, { targetId: targeted ? pick(others).id : undefined, text: key === "chat" ? "xin chào" : undefined }, now);
}

function play(withHuman: boolean, size: number) {
  const players: WerewolfPlayer[] = withHuman ? [{ id: "me", username: "Người Thật", avatar: "", isBot: false, alive: true, ready: true, marked: false }] : [];
  while (players.length < size) players.push(createBot(players));
  let state = initializeGame(players, { bet: 0, mode: "BOT", size });

  for (let step = 0; state.status === "PLAYING"; step++) {
    if (step > 200) fail("Ván lặp vô tận");
    checkSecrets(state);
    if (state.phase === "DAY_DISCUSSION") {
      stats.days++;
      const end = state.phaseEndsAt;
      let waiting = 0;
      for (let now = end - discussionTime(state); now < end; now += 1000) {
        const before = state.chat.length;
        const me = state.players.find((p) => p.id === "me" && p.alive);
        if (me && now < end - 20000 && !waiting && Math.random() < 0.08) { humanActs(state, me, now); stats.said++; waiting = now; continue; }
        state = tickBots(state, now);
        const message = state.chat.length > before || state.chat.at(-1)?.timestamp === now + TYPING_MS ? state.chat.at(-1)! : null;
        if (!message) continue;
        if (message.senderId === "me") fail("Bot nói thay người chơi");
        if (!message.text || /[{}]|undefined/.test(message.text)) fail("Câu lỗi: " + message.text);
        if (message.to === message.senderId) fail("Tự nói về mình: " + message.text);
        stats.lines++;
        if (waiting) { if (now - waiting <= 4000) stats.answered++; waiting = 0; }
      }
    }
    if (isNightPhase(state.phase) && isPackNight(state, "me")) {
      const before = state.secret.wolfChat?.length ?? 0;
      packSpeaks(state, "me", "cắn " + pick(state.players).username);
      state = tickBots(state, Date.now() + 2000);
      if (state.secret.wolfChat!.length < Math.min(60, before + (state.players.some((p) => p.isBot && p.alive && state.secret.roles[p.id] === "WEREWOLF") ? 2 : 1))) fail("Bầy Sói không đáp");
    }
    const victim = state.secret.markedTarget;
    const night = isNightPhase(state.phase);
    state = moveToNextPhase(completePhaseActions(state));
    if (night) {
      const dead = victim && !state.players.find((p) => p.id === victim)!.alive;
      if (victim && !dead && !state.news!.saved) fail("Người bị đánh dấu không chết cũng không được cứu");
      if (state.secret.markedTarget && state.secret.roles[state.secret.markedTarget] === "WEREWOLF") fail("Sói đánh dấu đồng bọn");
    }
  }
  if (!state.winner) fail("Ván kết thúc không có người thắng");
  if (calculateRewards(state).length !== size) fail("Thiếu phần thưởng");
  stats.rounds += state.round;
  return state;
}

for (const size of process.argv[3] ? [Number(process.argv[3])] : ROOM_SIZES) {
  for (const withHuman of [false, true]) {
    Object.assign(stats, { lines: 0, days: 0, said: 0, answered: 0, rounds: 0 });
    let village = 0;
    let longest = 0;
    for (let i = 0; i < GAMES; i++) {
      const end = play(withHuman, size);
      if (end.winner === "VILLAGE") village++;
      longest = Math.max(longest, end.round);
    }
    console.log(
      `${size} người${withHuman ? ", 1 người bấm bừa" : ""}: Dân thắng ${((village / GAMES) * 100).toFixed(0)}%, ${(stats.rounds / GAMES).toFixed(1)} đêm/ván, dài nhất ${longest}, ${(stats.lines / stats.days).toFixed(1)} câu bot/ngày` +
        (stats.said ? `, ${((stats.answered / stats.said) * 100).toFixed(0)}% câu của người được đáp trong 4 giây` : "")
    );
  }
}
