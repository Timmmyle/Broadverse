import { WerewolfState } from "./types";

/**
 * Trời sáng: người bị đánh dấu từ đêm trước chết (trừ khi được Bảo Vệ che),
 * rồi bầy Sói đánh dấu người mới cho đêm mai.
 */
export function processNightActions(state: WerewolfState): WerewolfState {
  const nextState = JSON.parse(JSON.stringify(state)) as WerewolfState;
  const secret = nextState.secret;
  const deaths: string[] = [];
  const seerId = Object.keys(secret.roles).find((id) => secret.roles[id] === "SEER");
  const seerTargetId = secret.seerTarget;

  secret.seerInspections ??= {};
  if (seerTargetId && seerId) {
    secret.seerInspections[seerTargetId] = true;
    secret.lastInspect = { round: nextState.round, id: seerTargetId };
  }

  const victim = nextState.players.find((p) => p.alive && p.id === secret.markedTarget);
  const saved = !!victim && secret.guardTarget === victim.id;
  if (victim && !saved) {
    victim.alive = false;
    deaths.push(victim.id);
    nextState.logs.push(`${victim.username} đã bị Sói giết`);
  }

  const wolves = nextState.players.filter((p) => p.alive && secret.roles[p.id] === "WEREWOLF").length;
  const others = nextState.players.filter((p) => p.alive).length - wolves;
  secret.markedTarget = wolves > 0 && wolves < others ? packTarget(state) : null;
  // Chỉ Sói và người này thấy dấu (xem serializer), nên nhật ký chung không nhắc tới
  for (const p of nextState.players) p.marked = p.id === secret.markedTarget;

  secret.lastGuardTarget = secret.guardTarget;
  secret.guardTarget = null;
  delete secret.wolfVotes;
  delete secret.seerTarget;

  const seerAlive = !!seerId && nextState.players.some((p) => p.id === seerId && p.alive);
  const hit = !!seerTargetId && secret.roles[seerTargetId] === "WEREWOLF";
  nextState.news = {
    round: nextState.round,
    deaths,
    saved,
    seer: seerTargetId ? (hit ? "hit" : "miss") : seerAlive ? "miss" : "none",
    alive: nextState.players.filter((p) => p.alive).length,
  };
  if (saved) nextState.logs.push("Có người được cứu khỏi nanh Sói");
  else if (!deaths.length) nextState.logs.push("Đêm qua không ai chết");
  nextState.logs.push({ hit: "Tiên Tri đã soi trúng Ma Sói", miss: "Tiên Tri chưa tìm ra Sói", none: "Không có tin từ Tiên Tri" }[nextState.news.seer]);

  return nextState;
}

/** Những người bầy Sói được đánh dấu đêm nay: không phải Sói, không phải người sắp bị giết. */
export function packOptions(state: WerewolfState) {
  const { roles, markedTarget } = state.secret;
  return state.players.filter((p) => p.alive && roles[p.id] !== "WEREWOLF" && p.id !== markedTarget);
}

/** Người được nhiều Sói chọn nhất. Ý của người chơi thật nặng hơn bot, ngang phiếu thì bốc thăm. */
export function packTarget(state: WerewolfState): string | null {
  const score: Record<string, number> = {};
  for (const p of state.players) {
    const target = p.alive && state.secret.wolfVotes?.[p.id];
    if (target) score[target] = (score[target] ?? 0) + (p.isBot ? 1 : 100);
  }
  const options = packOptions(state).map((p) => ({ id: p.id, value: (score[p.id] ?? 0) + Math.random() * 0.5 }));
  return options.sort((a, b) => b.value - a.value)[0]?.id ?? null;
}

/**
 * Resolves the votes of the Day Voting phase: counts votes, executes the person with the most votes.
 */
export function processLynchVotes(state: WerewolfState): WerewolfState {
  const nextState = JSON.parse(JSON.stringify(state)) as WerewolfState;
  const votes = nextState.votes;
  const ballots = Object.keys(votes)
    .sort(() => Math.random() - 0.5)
    .map((from) => ({ from, to: votes[from] && votes[from] !== "ABSTAIN" ? votes[from] : null }));

  // Count votes
  const voteCounts: Record<string, number> = {};
  let totalVotesCast = 0;

  Object.keys(votes).forEach(voterId => {
    const targetId = votes[voterId];
    if (targetId && targetId !== "ABSTAIN") {
      voteCounts[targetId] = (voteCounts[targetId] || 0) + 1;
      totalVotesCast++;
    }
  });

  if (totalVotesCast === 0) {
    nextState.logs.push("Không ai bị treo cổ");
    nextState.lynch = { id: null, tie: false, ballots };
    nextState.votes = {};
    return nextState;
  }

  // Find player with maximum votes
  let maxVotes = 0;
  let targetToLynchId: string | null = null;
  let isTie = false;

  Object.keys(voteCounts).forEach(targetId => {
    const count = voteCounts[targetId];
    if (count > maxVotes) {
      maxVotes = count;
      targetToLynchId = targetId;
      isTie = false;
    } else if (count === maxVotes) {
      isTie = true;
    }
  });

  if (isTie || !targetToLynchId) {
    nextState.logs.push("Hòa phiếu, không ai bị treo cổ");
  } else {
    const lynchedPlayer = nextState.players.find(p => p.id === targetToLynchId);
    if (lynchedPlayer) {
      lynchedPlayer.alive = false;
      lynchedPlayer.marked = false;
      
      nextState.logs.push(`${lynchedPlayer.username} bị treo cổ với ${maxVotes} phiếu`);

      // If the lynched player was the marked target, remove the mark
      if (nextState.secret.markedTarget === targetToLynchId) {
        nextState.secret.markedTarget = null;
      }
    }
  }

  nextState.lynch = { id: isTie ? null : targetToLynchId, tie: isTie, ballots };

  // Reset votes
  nextState.votes = {};

  return nextState;
}
