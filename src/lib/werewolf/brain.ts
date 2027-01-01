import { LINES, PLAYER_LINES, type LineKey, type PlayerLineKey } from "./lines";
import { isNightPhase } from "./constants";
import { packOptions, packTarget } from "./phase";
import { findTarget } from "./understand";
import type { Brain, ChatMessage, ChatTone, Mood, PlayerRole, Talk, WerewolfPlayer, WerewolfState } from "./types";

/**
 * Bộ não của bot: mỗi bot giữ mức nghi ngờ riêng (0-100), chỉ dựa vào điều nó được biết.
 * Mọi dữ liệu nằm trong state.secret.brain nên không bao giờ gửi về trình duyệt trong phòng online.
 * Các hàm ở đây sửa thẳng state được truyền vào.
 */

const MOODS: Record<Mood, { me: string; talk: number; reply: number }> = {
  nong: { me: "tao", talk: 1.5, reply: 0.95 },
  dua: { me: "tui", talk: 1.3, reply: 0.9 },
  it: { me: "mình", talk: 0.45, reply: 0.6 },
  logic: { me: "mình", talk: 1.15, reply: 0.85 },
  nhat: { me: "em", talk: 0.8, reply: 0.85 },
  lanh: { me: "tôi", talk: 1.35, reply: 0.85 },
};
const MOOD_KEYS = Object.keys(MOODS) as Mood[];
const BOT_NAMES = ["Minh", "Lan", "Tuấn", "Hà", "Phúc", "Vy", "Long", "Ngọc", "Khôi", "Thảo", "Bảo", "Quyên", "Đạt", "My", "Sơn", "Trang"];

export const ROLE_NAMES: Record<PlayerRole, string> = { WEREWOLF: "Ma Sói", SEER: "Tiên Tri", BODYGUARD: "Bảo Vệ", VILLAGER: "Dân Làng" };

const MOOD_LINES: Partial<Record<LineKey, Partial<Record<Mood, LineKey>>>> = {
  accuse: { nong: "accNong", dua: "accDua", logic: "accLogic", nhat: "accNhat" },
  deny: { nong: "denyNong", dua: "denyDua", nhat: "denyNhat", it: "denyIt" },
  death: { nong: "deathAngry" },
};
const HARD: LineKey[] = ["accuse", "accSilent", "accLoud", "accVote", "accDefend", "accStale"];
const SOFT: LineKey[] = ["probe", "answer", "change", "agree", "call"];
const HOT: LineKey[] = [...HARD, "seer", "seerLate", "seerCounter", "counter"];
const ASKS: LineKey[] = ["ask", "askWho", "probe", "press", "hear", "accSilent"];
const ACCUSES: LineKey[] = [...HARD, ...SOFT, "counter", "seer", "seerLate", "seerCounter"];

const rnd = Math.random;
const pick = <T,>(list: T[]): T => list[Math.floor(rnd() * list.length)];
const clamp = (v: number) => Math.max(2, Math.min(98, v));
const between = (lo: number, hi: number) => lo + Math.floor(rnd() * Math.max(1, hi - lo));
function weighted<T>(list: T[], weight: (item: T) => number): T {
  const weights = list.map(weight);
  let r = rnd() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < list.length; i++) if ((r -= weights[i]) <= 0) return list[i];
  return list[list.length - 1];
}

export function createBot(players: WerewolfPlayer[]): WerewolfPlayer {
  const names = BOT_NAMES.filter((name) => !players.some((p) => p.username === name));
  const moods = MOOD_KEYS.filter((mood) => !players.some((p) => p.mood === mood));
  return {
    id: `bot_${rnd().toString(36).substring(2, 9)}`,
    username: pick(names),
    avatar: "avatar_chicken.png",
    isBot: true,
    alive: true,
    ready: true,
    marked: false,
    mood: pick(moods.length ? moods : MOOD_KEYS),
  };
}

/** Vai mà người chơi được tự nhận bằng nút bấm: đúng vai của mình, riêng Sói nhận một vai giả giữ nguyên cả ván. */
export function createClaims(roles: Record<string, PlayerRole>): Record<string, PlayerRole> {
  const fakes: PlayerRole[] = ["SEER", "BODYGUARD", "VILLAGER"];
  return Object.fromEntries(Object.entries(roles).map(([id, role]) => [id, role === "WEREWOLF" ? pick(fakes) : role]));
}

// ---- Đọc trạng thái ----

const aliveOf = (s: WerewolfState) => s.players.filter((p) => p.alive);
const byId = (s: WerewolfState, id?: string | null) => s.players.find((p) => p.id === id);
const isWolf = (s: WerewolfState, p: WerewolfPlayer) => s.secret.roles[p.id] === "WEREWOLF";

/** Phòng đang chơi dở từ bản cũ chưa có bộ não nên phải tạo khi cần. */
function brainOf(s: WerewolfState): Brain {
  const brain = (s.secret.brain ??= { sus: {}, markClaim: {}, seerClaim: {}, used: {}, doubters: [], ballots: [], lynched: null, hits: 0, talk: null });
  for (const p of s.players) {
    if (!p.isBot) continue;
    const sus = (brain.sus[p.id] ??= {});
    for (const q of s.players) if (q.id !== p.id) sus[q.id] ??= 30 + rnd() * 14;
  }
  return brain;
}

const susOf = (s: WerewolfState, p: WerewolfPlayer, q: WerewolfPlayer) => brainOf(s).sus[p.id]?.[q.id] ?? 40;
const knows = (s: WerewolfState, p: WerewolfPlayer, q: WerewolfPlayer) => s.secret.roles[p.id] === "SEER" && !!s.secret.seerInspections?.[q.id];

function addSus(s: WerewolfState, p: WerewolfPlayer, q: WerewolfPlayer, delta: number) {
  if (!p.isBot || p.id === q.id || knows(s, p, q)) return;
  brainOf(s).sus[p.id][q.id] = clamp(susOf(s, p, q) + delta);
}
function setSus(s: WerewolfState, p: WerewolfPlayer, q: WerewolfPlayer, value: number) {
  if (p.isBot && p.id !== q.id) brainOf(s).sus[p.id][q.id] = value;
}

/** Mức nghi ngờ trung bình của các bot khác dành cho q. */
function heat(s: WerewolfState, q: WerewolfPlayer): number {
  const bots = aliveOf(s).filter((p) => p.isBot && p.id !== q.id);
  return bots.length ? bots.reduce((sum, p) => sum + susOf(s, p, q), 0) / bots.length : 40;
}
/** Người mà p sẽ công khai nghi. Sói đẩy nghi ngờ về phía người vốn đã bị nghi. */
function suspect(s: WerewolfState, p: WerewolfPlayer): { q: WerewolfPlayer; level: number } {
  const everyone = aliveOf(s).filter((q) => q.id !== p.id);
  const prey = everyone.filter((q) => !mates(s, p, q) || (heat(s, q) > 62 && rnd() < 0.35));
  const others = prey.length ? prey : everyone;
  const score = (q: WerewolfPlayer) => (isWolf(s, p) ? heat(s, q) + 10 + (rnd() - 0.5) * 14 : susOf(s, p, q) + (rnd() - 0.5) * 8);
  return others.map((q) => ({ q, level: score(q) })).sort((a, b) => b.level - a.level)[0];
}
/** Hai con Sói biết mặt nhau. Chúng tránh tố nhau, trừ khi cả làng đã nghi quá rồi. */
const mates = (s: WerewolfState, p: WerewolfPlayer, q: WerewolfPlayer) => p.id !== q.id && isWolf(s, p) && isWolf(s, q);

// ---- Ban đêm ----

export function botNightTarget(s: WerewolfState, p: WerewolfPlayer): string | null {
  const brain = brainOf(s);
  const alive = aliveOf(s);
  const others = alive.filter((q) => q.id !== p.id);
  const role = s.secret.roles[p.id];

  if (role === "WEREWOLF") {
    const options = packOptions(s);
    if (!options.length) return null;
    if (Object.keys(s.secret.wolfVotes ?? {}).length) return packTarget(s); // theo ý cả bầy
    return weighted(options, (q) => 1 + (q.id in brain.seerClaim ? 7 : 0) + Math.max(0, 45 - heat(s, q)) / 14 + (q.mood === "lanh" ? 0.6 : 0)).id;
  }
  if (role === "SEER") {
    const fresh = others.filter((q) => !knows(s, p, q));
    if (!fresh.length) return others[0]?.id ?? null;
    return fresh.map((q) => ({ q, v: susOf(s, p, q) + rnd() * 16 })).sort((a, b) => b.v - a.v)[0].q.id;
  }
  if (role === "BODYGUARD") {
    const options = alive.filter((q) => q.id !== s.secret.lastGuardTarget);
    return weighted(options, (q) => {
      if (q.id === p.id) return s.secret.markedTarget === p.id ? 9 : 1.3; // người bị đánh dấu tự biết
      const claimed = brain.markClaim[q.id] === s.round - 1;
      const trusted = susOf(s, p, q) < 52;
      return (claimed ? (trusted ? 3 : 1) : 1) + (q.id in brain.seerClaim && trusted ? 6 : 0);
    }).id;
  }
  return null;
}

/** Trời sáng: nguội bớt nghi ngờ cũ, rồi soi lại những lời đã nói hôm qua. */
export function brainAfterNight(s: WerewolfState) {
  const brain = brainOf(s);
  const news = s.news;
  const alive = aliveOf(s);
  if (!news) return;
  if (news.seer === "hit") brain.hits++;
  const stale = news.saved ? [] : alive.filter((p) => news.round > 1 && brain.markClaim[p.id] === news.round - 1);
  for (const p of alive) {
    if (!p.isBot) continue;
    for (const q of alive) {
      if (q.id === p.id) continue;
      if (knows(s, p, q)) setSus(s, p, q, isWolf(s, q) ? 98 : 2);
      else brain.sus[p.id][q.id] += (38 - susOf(s, p, q)) * 0.1;
    }
    for (const q of stale) addSus(s, p, q, 30);
    for (const death of news.deaths) {
      // Người khai Tiên Tri mà bị Sói giết thì lời khai đáng tin: nghi ngay người đó đã tố
      const named = byId(s, brain.seerClaim[death]);
      if (named?.alive) addSus(s, p, named, 30);
      for (const vote of brain.ballots) {
        const voter = byId(s, vote.from);
        if (vote.to === death && voter) addSus(s, p, voter, 5);
      }
      if (brain.markClaim[death] === news.round - 1) {
        for (const id of brain.doubters) { const q = byId(s, id); if (q) addSus(s, p, q, 9); }
      }
    }
  }
  brain.doubters = [];
}

// ---- Bỏ phiếu ----

export function castBotVotes(s: WerewolfState) {
  const alive = aliveOf(s);
  const tally: Record<string, number> = {};
  for (const to of Object.values(s.votes)) if (to !== "ABSTAIN") tally[to] = (tally[to] ?? 0) + 1;
  for (const p of [...alive].sort(() => rnd() - 0.5)) {
    if (!p.isBot || s.votes[p.id]) continue;
    const wolf = isWolf(s, p);
    const best = alive
      .filter((q) => q.id !== p.id && (!mates(s, p, q) || ((tally[q.id] ?? 0) >= 2 && heat(s, q) > 58)))
      .map((q) => ({ q, v: wolf ? heat(s, q) + (tally[q.id] ?? 0) * 4 + (rnd() - 0.5) * 10 : susOf(s, p, q) + (tally[q.id] ?? 0) * 2.5 + (rnd() - 0.5) * 10 }))
      .sort((a, b) => b.v - a.v)[0];
    // Càng về sau càng dứt khoát, để ván không kéo dài mãi vì toàn phiếu trắng
    const enough = 50 - 6 * Math.max(0, s.round - 2);
    const target = best && (wolf || best.v > enough) ? best.q : null;
    s.votes[p.id] = target ? target.id : "ABSTAIN";
    if (target) tally[target.id] = (tally[target.id] ?? 0) + 1;
  }
}

export function brainAfterVote(s: WerewolfState) {
  const brain = brainOf(s);
  brain.ballots = s.lynch?.ballots ?? [];
  brain.lynched = s.lynch?.id ?? null;
}

// ---- Trò chuyện ----

const LINE_MS = 6500; // nhịp nói bình thường của cả bàn bot
const HOLD_MS = 15000; // chờ người chơi gõ hoặc trả lời, tối đa chừng này
export const TYPING_MS = 1800; // thời gian hiện "đang gõ" trước khi câu của bot hiện ra

function startTalk(s: WerewolfState, now: number): Talk {
  const brain = brainOf(s);
  const alive = aliveOf(s);
  const bots = alive.filter((p) => p.isBot);
  const talk: Talk = { round: s.round, queue: [], plan: [], lines: 0, last: null, called: false, prio: 0, spoken: {}, accused: {}, sided: {}, told: [], accuser: null, nextAt: now + 1500, held: 0, asking: null };
  brain.talk = talk;
  if (!bots.length) return talk;

  const any = (ok: (p: WerewolfPlayer) => boolean = () => true) => { const list = bots.filter(ok); return pick(list.length ? list : bots).id; };
  const notSeer = (p: WerewolfPlayer) => s.secret.roles[p.id] !== "SEER";
  const news = s.news;
  if (news?.deaths.length) talk.queue.push([any(), "death", news.deaths[0]]);
  else if (news?.saved) talk.queue.push([any(), "saved"]);
  else if (s.round > 1 && brain.lynched) talk.queue.push([any(), "deduce", brain.lynched]);
  else talk.queue.push([any(), "quiet"]);
  if (news?.seer === "hit") talk.queue.push([any(notSeer), "hit"]);
  else if (rnd() < 0.6) talk.queue.push([any(), news?.seer === "none" ? "noSeer" : "noHit"]);
  for (const p of alive) {
    if (s.round > 1 && news && !news.saved && brain.markClaim[p.id] === s.round - 1 && bots.some((b) => b.id !== p.id)) talk.queue.push([any((b) => b.id !== p.id), "accStale", p.id]);
  }
  if (alive.length <= 3) talk.queue.push([any(), "panic"]);

  // Việc quan trọng phải kịp nói trước khi hết giờ
  const total = Math.max(3, (s.phaseEndsAt - now) / LINE_MS);
  const at = (from: number, to: number) => between(Math.round(total * from), Math.round(total * to));
  const seer = bots.find((p) => !notSeer(p));
  const caught = seer && alive.find((q) => knows(s, seer, q) && isWolf(s, q));
  if (seer && caught && rnd() < 0.7) talk.plan.push({ at: at(0.2, 0.5), line: [seer.id, seer.id in brain.seerClaim ? "seerLate" : "seer", caught.id] });
  const marked = byId(s, s.secret.markedTarget);
  if (marked?.alive && marked.isBot && rnd() < (marked.mood === "it" ? 0.35 : 0.58)) talk.plan.push({ at: at(0.2, 0.7), line: [marked.id, "mark"] });
  const wolves = bots.filter((p) => isWolf(s, p));
  if (wolves.length) {
    const wolf = pick(wolves);
    if (rnd() < 0.15) talk.plan.push({ at: at(0.3, 0.7), line: [wolf.id, "markFake"] });
    else if (brain.hits > 0 && !alive.some((p) => p.id in brain.seerClaim) && rnd() < 0.15) talk.plan.push({ at: at(0.3, 0.7), line: [wolf.id, "seer", suspect(s, wolf).q.id] });
  }
  return talk;
}

const talkOf = (s: WerewolfState, now: number) => {
  const talk = brainOf(s).talk;
  return talk?.round === s.round ? talk : startTalk(s, now);
};

function botLine(s: WerewolfState, p: WerewolfPlayer, key: LineKey, x?: WerewolfPlayer, y?: WerewolfPlayer): string {
  const { used } = brainOf(s);
  const mood = p.mood ?? "lanh";
  const fresh = (k: LineKey) => LINES[k].map((_, i) => i).filter((i) => !used[k + i]);
  const alt = MOOD_LINES[key]?.[mood];
  const from = alt && rnd() < 0.7 && fresh(alt).length ? alt : key;
  let options = fresh(from);
  if (!options.length) {
    LINES[from].forEach((_, i) => delete used[from + i]);
    options = fresh(from);
  }
  const index = pick(options);
  used[from + index] = 1;
  const values: Record<string, string> = { x: x?.username ?? "", y: y?.username ?? "", n: String(aliveOf(s).length) };
  return LINES[from][index]
    .replace(/\{me\}/g, MOODS[mood].me)
    .replace(/(^|[.!?…] )(\p{Ll})/gu, (_, before: string, letter: string) => before + letter.toUpperCase())
    .replace(/\{(x|y|n)\}/g, (_, name: string) => values[name]); // sau cùng, để giữ đúng tên người chơi
}

const toneOf = (key: LineKey | "unsure" | "chat"): ChatTone => {
  const k = key as LineKey;
  if (ASKS.includes(k)) return "ask";
  if (ACCUSES.includes(k)) return "accuse";
  if (k === "trust" || k === "side" || k === "seerClear") return "trust";
  return "plain";
};

/** Một câu được nói ra: tác động lên mức nghi ngờ của các bot, và xếp hàng câu đáp lại. */
function say(s: WerewolfState, talk: Talk, p: WerewolfPlayer, key: LineKey | "unsure" | "chat", x: WerewolfPlayer | undefined, y: WerewolfPlayer | undefined, text: string, factor = 1) {
  const brain = brainOf(s);
  const listeners = aliveOf(s).filter((l) => l.id !== p.id);
  const human = !p.isBot;
  talk.spoken[p.id] = (talk.spoken[p.id] ?? 0) + 1;
  talk.last = p.id;
  const add = (l: WerewolfPlayer, q: WerewolfPlayer, d: number) => addSus(s, l, q, d * factor);
  const reply = (from: WerewolfPlayer, k: LineKey, to?: WerewolfPlayer, about?: WerewolfPlayer) => { if (from.isBot) talk.queue.unshift([from.id, k, to?.id, about?.id]); };
  const trust = (l: WerewolfPlayer) => 1 - susOf(s, l, p) / 100;
  const another = (...not: (WerewolfPlayer | undefined)[]) => {
    const list = listeners.filter((z) => z.isBot && !not.some((n) => n?.id === z.id));
    return list.length ? weighted(list, (z) => MOODS[z.mood ?? "lanh"].talk / (1 + (talk.spoken[z.id] ?? 0) * 0.4)) : null;
  };
  const realSeer = listeners.find((q) => s.secret.roles[q.id] === "SEER");

  if (x && (HARD.includes(key as LineKey) || SOFT.includes(key as LineKey))) {
    const hard = HARD.includes(key as LineKey);
    const minor = key === "agree" || key === "call";
    const weight = hard ? 9 : key === "agree" ? 5 : 4;
    for (const l of listeners) {
      if (l.id === x.id) continue;
      add(l, x, weight * trust(l) * (0.5 + rnd()));
      if (susOf(s, l, x) < 24) add(l, p, 4);
    }
    add(x, p, hard ? 9 : 3);
    (talk.accused[p.id] ??= []).push(x.id);
    if (human || rnd() < MOODS[x.mood ?? "lanh"].reply * (minor ? 0.4 : 1)) {
      const h = heat(s, x);
      const z = another(x);
      if (z && (human || rnd() < 0.62)) {
        const level = mates(s, z, x) ? (heat(s, x) > 62 ? 60 : 35) : isWolf(s, z) ? 60 : susOf(s, z, x);
        reply(z, level > 50 ? "agree" : level < 40 ? "side" : "waver", x, p);
      }
      const role = s.secret.roles[x.id];
      const claimedToday = brain.markClaim[x.id] === s.round;
      if (x.id === s.secret.markedTarget && !claimedToday && rnd() < 0.55) reply(x, "mark");
      else if (role === "BODYGUARD" && h > 54) reply(x, "guard");
      else if (role === "SEER" && h > 52 && !(x.id in brain.seerClaim)) {
        const seen = listeners.filter((q) => q.id !== x.id && knows(s, x, q));
        const wolf = seen.find((q) => isWolf(s, q));
        const clear = seen.find((q) => !isWolf(s, q));
        if (wolf) reply(x, "seer", wolf);
        else if (clear) reply(x, "seerClear", clear);
        else reply(x, "deny", p);
      } else if (isWolf(s, x) && h > 54 && !claimedToday && rnd() < 0.22) reply(x, "markFake");
      else reply(x, rnd() < (x.mood === "nong" ? 0.5 : 0.28) ? "counter" : "deny", p);
    }
  }
  if (key === "deny" || key === "guard") for (const l of listeners) add(l, p, -2 - rnd() * (key === "guard" ? 12 : 3));
  if (key === "counter" && x) {
    for (const l of listeners) if (l.id !== x.id) add(l, x, 6 * trust(l));
    add(x, p, 5);
  }
  if ((key === "side" || key === "trust") && x) {
    for (const l of listeners) {
      if (l.id === x.id) continue;
      add(l, x, -5 * trust(l));
      if (susOf(s, l, x) > 60) add(l, p, 4);
    }
    if (key === "side") talk.sided[p.id] = x.id;
  }
  if ((key === "ask" || key === "askWho") && x) {
    add(p, x, 3);
    if (human || rnd() < 0.9) reply(x, "answer", suspect(s, x).q);
  }

  if (key === "mark" || key === "markFake") {
    const rival = listeners.find((q) => brain.markClaim[q.id] === s.round);
    brain.markClaim[p.id] = s.round;
    for (const l of listeners) {
      add(l, p, susOf(s, l, p) < 55 ? -9 : 4);
      if (rival && l.id !== rival.id) { add(l, rival, 12); add(l, p, 16); }
    }
    if (rival && p.id === s.secret.markedTarget) setSus(s, p, rival, 94);
    if (rival && rival.id === s.secret.markedTarget) { setSus(s, rival, p, 94); reply(rival, "accuse", p); }
    const z = another(rival);
    const z2 = another(z ?? undefined, rival);
    const doubts = (l: WerewolfPlayer, limit: number) => (mates(s, l, p) ? false : isWolf(s, l) ? rnd() < 0.6 : susOf(s, l, p) > limit);
    if (rival) { if (z) reply(z, "markClash", rival, p); }
    else {
      if (z2 && rnd() < 0.5) reply(z2, doubts(z2, 42) ? "markDoubt" : "markBelieve", p);
      if (z) reply(z, doubts(z, 36) ? "markDoubt" : "markBelieve", p);
    }
  }
  if (key === "markDoubt" && x) {
    for (const l of listeners) add(l, x, 3 * trust(l));
    if (!brain.doubters.includes(p.id)) brain.doubters.push(p.id);
  }
  if (key === "markBelieve" && x) for (const l of listeners) add(l, x, -3);

  if ((key === "seer" || key === "seerLate") && x) {
    const first = !(p.id in brain.seerClaim);
    const ok = brain.hits > 0; // bản tin đã báo soi trúng Sói thì lời khai mới khớp
    brain.seerClaim[p.id] = x.id;
    for (const l of listeners) {
      if (l.id === x.id) { if (!isWolf(s, l)) setSus(s, l, p, 97); continue; }
      if (l.id === realSeer?.id) { setSus(s, l, p, 97); continue; }
      if (!ok) add(l, p, 38);
      else if (susOf(s, l, p) > 66) add(l, p, 4);
      else { add(l, x, first ? 14 : 5); add(l, p, first ? -9 : -2); }
    }
    const z = another(x);
    if (z && !ok) reply(z, "seerNoProof", p);
    else if (z && rnd() < 0.7) { if (isWolf(s, z) || rnd() < 0.5) reply(z, "seerDoubt", p); else reply(z, "seerBelieve", x); }
    reply(x, isWolf(s, x) && !(x.id in brain.seerClaim) && rnd() < 0.8 ? "seerCounter" : "caught", p);
    if (realSeer && realSeer.id !== x.id && rnd() < 0.9) reply(realSeer, "seerCounter", p);
  }
  if (key === "seerCounter" && x) {
    brain.seerClaim[p.id] ??= x.id;
    for (const l of listeners) {
      if (l.id === x.id) continue;
      const believe = susOf(s, l, x) - susOf(s, l, p) > -12;
      add(l, x, believe ? 24 : 6);
      add(l, p, believe ? -8 : 12);
    }
  }
  if (key === "seerClear" && x) {
    brain.seerClaim[p.id] ??= null;
    for (const l of listeners) { add(l, x, -18); add(l, p, -14); }
  }
  if (key === "seerNoProof" && x) for (const l of listeners) if (l.id !== x.id) add(l, x, 8);
  if ((key === "caught" || key === "seerBelieve") && x) for (const l of listeners) if (l.id !== x.id) add(l, x, 5);

  if (human) {
    // Người chơi nói câu nào cũng phải có bot đáp lại
    const z = another(x);
    const accuser = byId(s, talk.accuser);
    const foe = accuser?.alive && accuser.isBot ? accuser : another();
    if (key === "trust" && x) { if (z) reply(z, !isWolf(s, z) && susOf(s, z, x) > 42 ? "trustNo" : "trustOk", x); reply(x, "thanks", p); }
    if ((key === "deny" || key === "guard") && foe) reply(foe, isWolf(s, foe) || susOf(s, foe, p) > 40 ? "denyNo" : "denyOk", p);
    if (key === "counter" && x) { if (z) reply(z, susOf(s, z, x) > 44 ? "agree" : "waver", x, p); reply(x, "deny", p); }
    if (key === "seerClear" && x) { if (z) reply(z, "seerDoubt", p); reply(x, "thanks", p); if (realSeer) reply(realSeer, "seerCounter", p); }
    if (key === "unsure" && z) reply(z, "press", p);
    if (key === "chat" && z) reply(z, "hear", p);
  } else if (x && !x.isBot && toneOf(key) === "accuse") talk.accuser = p.id;

  const message: ChatMessage = {
    id: `msg_${p.id}_${s.version}_${Math.floor(rnd() * 1e6)}`,
    senderId: p.id,
    senderName: p.username,
    text,
    timestamp: 0,
    round: s.round,
    to: x && x.id !== p.id ? x.id : undefined,
    tone: toneOf(key),
    hot: HOT.includes(key as LineKey) || undefined,
  };
  return message;
}

/** Chọn câu tiếp theo. null nghĩa là bot đã nói xong phần của mình. */
function nextLine(s: WerewolfState, talk: Talk, ending: boolean): [WerewolfPlayer, LineKey, WerewolfPlayer?, WerewolfPlayer?] | null {
  const alive = aliveOf(s);
  const bots = alive.filter((p) => p.isBot);
  talk.lines++;
  const due = talk.plan.findIndex((e) => e.at <= talk.lines);
  if (due >= 0 && talk.lines > 2 && !talk.prio) {
    const [from, key, x, y] = talk.plan.splice(due, 1)[0].line;
    const claimed = key.startsWith("mark") && brainOf(s).markClaim[from] === s.round; // đã khai lúc bị tố
    if (!claimed) return [byId(s, from)!, key, byId(s, x), byId(s, y)];
  }
  while (talk.queue.length) {
    const [from, key, x, y] = talk.queue.shift()!;
    talk.prio = Math.max(0, talk.prio - 1);
    const p = byId(s, from);
    if (!p?.alive || p.id === talk.last) continue;
    talk.queue.length = Math.min(talk.queue.length, 4);
    return [p, key, byId(s, x), byId(s, y)];
  }
  if (ending && talk.called) return null;

  const notLast = bots.filter((p) => p.id !== talk.last);
  const free = notLast.length ? notLast : bots;
  if (ending) {
    talk.called = true;
    const hottest = alive.map((q) => ({ q, h: heat(s, q) })).sort((a, b) => b.h - a.h)[0];
    const callers = free.filter((q) => q.id !== hottest.q.id);
    if (!callers.length) return null;
    return hottest.h > 42 ? [pick(callers), "call", hottest.q] : [pick(callers), "callNone"];
  }
  const p = weighted(free, (q) => MOODS[q.mood ?? "lanh"].talk / (1 + (talk.spoken[q.id] ?? 0) * 0.55));
  const mute = alive.find((q) => q.id !== talk.last && q.id !== p.id && !talk.spoken[q.id]);
  if (mute && talk.lines > 5 && rnd() < 0.4) return [p, rnd() < 0.5 && susOf(s, p, mute) > 40 ? "accSilent" : "ask", mute];

  const { q: x, level } = suspect(s, p);
  const accused = talk.accused[p.id] ?? [];
  if (level <= 47 && rnd() >= 0.4) return rnd() < 0.45 ? [p, "banter"] : [p, "askWho", x];
  if (accused.includes(x.id) && rnd() < 0.6) {
    if (rnd() < 0.5) return [p, "banter"];
    return [p, "trust", alive.filter((q) => q.id !== p.id).sort((a, b) => susOf(s, p, a) - susOf(s, p, b))[0]];
  }
  if (accused.length && !accused.includes(x.id) && rnd() < 0.5) return [p, "change", x];
  if (level < 50 && rnd() < 0.5) return [p, "probe", x];
  const brain = brainOf(s);
  const ballot = brain.ballots.find((v) => v.from === x.id && v.to && v.to !== p.id && v.to === brain.lynched);
  const sided = byId(s, talk.sided[x.id]);
  const options: [LineKey, WerewolfPlayer?][] = [["accuse"]];
  if ((talk.spoken[x.id] ?? 0) >= 3) options.push(["accLoud"]);
  if (ballot) options.push(["accVote", byId(s, ballot.to)]);
  if (sided?.alive && sided.id !== p.id) options.push(["accDefend", sided]);
  const [key, y] = pick(options);
  return [p, key, x, y];
}

function pushMessage(s: WerewolfState, message: ChatMessage, at: number) {
  message.timestamp = at;
  s.chat.push(message);
  if (s.chat.length > 80) s.chat.splice(0, s.chat.length - 80);
  s.version++;
}

/** Tới lượt bot nói chưa? Dùng để khỏi khóa phòng và ghi database khi không có gì mới. */
export function botsCanTalk(s: WerewolfState, now = Date.now()): boolean {
  if (s.status === "PLAYING" && isNightPhase(s.phase)) {
    if (!packListens(s)) return false;
    const pack = s.secret.brain?.pack;
    return pack?.round !== s.round || (pack.queue.length > 0 && now >= pack.queue[0].at);
  }
  if (s.status !== "PLAYING" || s.phase !== "DAY_DISCUSSION") return false;
  if (!s.players.some((p) => p.isBot && p.alive) || s.phaseEndsAt - now < 3000) return false;
  const talk = s.secret.brain?.talk;
  return talk?.round !== s.round || now >= talk.nextAt;
}

/** Cho bot nói tối đa một câu. */
export function botTalk(s: WerewolfState, now = Date.now()) {
  if (!botsCanTalk(s, now)) return;
  const talk = talkOf(s, now);
  if (now < talk.nextAt) return;
  const humans = aliveOf(s).filter((p) => !p.isBot).length;

  const quiet = byId(s, talk.asking);
  talk.asking = null;
  if (quiet?.alive) {
    const bots = aliveOf(s).filter((p) => p.isBot && p.id !== talk.last);
    if (bots.length) talk.queue.unshift([pick(bots).id, "accSilent", quiet.id]);
  }
  const line = nextLine(s, talk, s.phaseEndsAt - now < 14000);
  if (!line) {
    talk.nextAt = now + 5000;
    return;
  }
  const [p, key, x, y] = line;
  const message = say(s, talk, p, key, x, y, botLine(s, p, key, x, y));
  const showAt = now + TYPING_MS;
  pushMessage(s, message, showAt);
  talk.held = 0;
  // Càng đông người thật thì bot nói càng thưa
  let gap = talk.prio ? 1700 : (LINE_MS - TYPING_MS) * (1 + 0.35 * Math.max(0, humans - 1));
  if (message.tone === "ask" && x && !x.isBot && key !== "accSilent") {
    talk.asking = x.id;
    gap = humans > 1 ? 8000 : HOLD_MS;
  }
  talk.nextAt = showAt + gap;
}

/** Người chơi đang gõ hoặc đang chọn câu: bot nhường, nhưng không chờ mãi. */
export function holdBots(s: WerewolfState, now = Date.now()) {
  if (s.phase !== "DAY_DISCUSSION" || !s.players.some((p) => p.isBot && p.alive)) return;
  const talk = talkOf(s, now);
  if (talk.held >= HOLD_MS) return;
  talk.held += 3000;
  talk.nextAt = Math.max(talk.nextAt, now + 4000);
}

/** Người chơi nói. text bỏ trống thì dùng câu mẫu của nút bấm. */
export function humanSpeaks(s: WerewolfState, playerId: string, key: PlayerLineKey | "chat", options: { targetId?: string; text?: string; role?: PlayerRole } = {}, now = Date.now()) {
  const p = byId(s, playerId)!;
  const x = byId(s, options.targetId);
  const talk = talkOf(s, now);
  const before = talk.queue.length;
  const role = options.role ?? claimOf(s, playerId);
  const text = options.text ?? PLAYER_LINES[key as PlayerLineKey].replace("{x}", x?.username ?? "").replace("{role}", ROLE_NAMES[role]);

  let act: LineKey | "unsure" | "chat";
  if (key === "claim") {
    // Nhận là Dân thì như lời chối, nhận vai khác có sức nặng hơn
    act = role === "VILLAGER" ? "deny" : "guard";
    if (role === "SEER") {
      brainOf(s).seerClaim[playerId] ??= null;
      const real = aliveOf(s).find((q) => q.id !== playerId && q.isBot && s.secret.roles[q.id] === "SEER");
      if (real) talk.queue.unshift([real.id, "seerCounter", playerId]);
    }
  } else act = key;

  // Lặp lại cùng một câu thì bot bớt bị ảnh hưởng
  const id = `${playerId}${key}${options.targetId ?? ""}`;
  const message = say(s, talk, p, act, x, undefined, text, talk.told.includes(id) ? 0.25 : 1);
  talk.told.push(id);
  pushMessage(s, message, now);
  talk.prio = Math.max(0, talk.queue.length - before);
  talk.held = 0;
  if (talk.asking === playerId) talk.asking = null;
  if (talk.prio) talk.nextAt = now + 1000;
}

// ---- Bầy Sói nói riêng ban đêm ----

const packOf = (s: WerewolfState) => aliveOf(s).filter((p) => isWolf(s, p));
/** Bot chỉ nói riêng khi trong bầy có người thật nghe. */
const packListens = (s: WerewolfState) => packOf(s).some((p) => p.isBot) && packOf(s).some((p) => !p.isBot);
export const isPackNight = (s: WerewolfState, playerId: string) => isNightPhase(s.phase) && packOf(s).length > 1 && packOf(s).some((p) => p.id === playerId);

function addPackMessage(s: WerewolfState, p: WerewolfPlayer, text: string, now: number) {
  const message = { id: `pack_${p.id}_${s.version}_${Math.floor(rnd() * 1e6)}`, senderId: p.id, senderName: p.username, text, timestamp: now, round: s.round };
  s.secret.wolfChat = [...(s.secret.wolfChat ?? []), message].slice(-60);
  s.version++;
}

/** Bot Sói nói câu đã tới giờ. Đầu đêm: một con đề nghị mục tiêu, có khi con khác dặn thêm. */
export function packTalk(s: WerewolfState, now = Date.now()) {
  if (!packListens(s)) return;
  const brain = brainOf(s);
  if (brain.pack?.round !== s.round) {
    const bots = packOf(s).filter((p) => p.isBot).sort(() => rnd() - 0.5);
    const target = byId(s, s.secret.wolfVotes?.[bots[0].id]);
    brain.pack = { round: s.round, queue: [] };
    if (target) brain.pack.queue.push({ at: now + 1500, from: bots[0].id, text: botLine(s, bots[0], "packPick", target) });
    if (rnd() < 0.5) brain.pack.queue.push({ at: now + 6000, from: bots.at(-1)!.id, text: botLine(s, bots.at(-1)!, "packTalk") });
  }
  const due = brain.pack.queue[0];
  if (!due || now < due.at) return;
  brain.pack.queue.shift();
  const speaker = byId(s, due.from);
  if (speaker?.alive) addPackMessage(s, speaker, due.text, now);
}

/** Người chơi thật đã chọn thì bot trong bầy theo. */
export function followPack(s: WerewolfState, targetId: string) {
  for (const p of packOf(s)) if (p.isBot) (s.secret.wolfVotes ??= {})[p.id] = targetId;
}

/** Người chơi Sói nói với bầy. Nhắc tên ai thì bot đồng ý đánh dấu người đó. */
export function packSpeaks(s: WerewolfState, playerId: string, text: string, now = Date.now()) {
  packTalk(s, now); // để đêm nay đã có mục tiêu sẵn
  addPackMessage(s, byId(s, playerId)!, text, now);
  const bots = packOf(s).filter((p) => p.isBot);
  if (!bots.length) return;
  const wanted = findTarget(text, packOptions(s));
  if (wanted) followPack(s, wanted.id);
  const bot = pick(bots);
  const target = wanted ?? byId(s, s.secret.wolfVotes?.[bot.id] ?? packTarget(s));
  if (target) followPack(s, target.id);
  const pack = brainOf(s).pack!;
  pack.queue = target ? [{ at: now + 1600, from: bot.id, text: botLine(s, bot, wanted ? "packOk" : "packHear", target) }] : [];
}

export const claimOf = (s: WerewolfState, playerId: string): PlayerRole =>
  s.secret.claims?.[playerId] ?? (s.secret.roles[playerId] === "WEREWOLF" ? "VILLAGER" : s.secret.roles[playerId]);
