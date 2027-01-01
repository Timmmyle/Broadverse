import { WerewolfState, WerewolfPlayer, PlayerRole, SecretState, ChatMessage, GameSettings } from "./types";
import { PHASE_DURATIONS, discussionTime, isNightPhase, rolesFor, verdictTime } from "./constants";
import { processNightActions, processLynchVotes, packOptions } from "./phase";
import { botNightTarget, botTalk, packTalk, brainAfterNight, brainAfterVote, castBotVotes, createClaims } from "./brain";

/**
 * Initializes a new Werewolf game session. Chia vai theo số người (xem rolesFor).
 */
export function initializeGame(
  playersInput: Pick<WerewolfPlayer, "id" | "username" | "avatar" | "isBot" | "mood">[],
  settings: GameSettings
): WerewolfState {
  const roles = rolesFor(playersInput.length);
  for (let i = roles.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [roles[i], roles[j]] = [roles[j], roles[i]];
  }

  const players: WerewolfPlayer[] = playersInput.map((p) => ({
    id: p.id,
    username: p.username,
    avatar: p.avatar,
    isBot: p.isBot,
    alive: true,
    ready: false,
    marked: false,
    mood: p.mood,
  }));

  const rolesMap: Record<string, PlayerRole> = {};
  players.forEach((p, idx) => {
    rolesMap[p.id] = roles[idx];
  });

  const secret: SecretState = {
    roles: rolesMap,
    markedTarget: null,
    guardTarget: null,
    lastGuardTarget: null,
    seerInspections: {},
    claims: createClaims(rolesMap),
  };

  const initialLogs = [
    "Vai đã được chia. Ván đấu bắt đầu.",
  ];

  return {
    version: 1,
    status: "PLAYING",
    phase: "ROLE_REVEAL",
    round: 1,
    phaseEndsAt: Date.now() + PHASE_DURATIONS.ROLE_REVEAL,
    winner: null,
    players,
    secret,
    votes: {},
    chat: [],
    logs: initialLogs,
    settings,
  };
}

/**
 * Checks the win conditions of the game.
 * Village wins if Werewolf is dead.
 * Werewolf wins if alive werewolves >= alive villagers.
 */
export function checkWinCondition(state: WerewolfState): "VILLAGE" | "WEREWOLF" | null {
  const secret = state.secret;
  if (!secret || !secret.roles) return null;

  let aliveWolfCount = 0;
  let aliveVillagerCount = 0;

  state.players.forEach(p => {
    if (p.alive) {
      if (secret.roles[p.id] === "WEREWOLF") {
        aliveWolfCount++;
      } else {
        aliveVillagerCount++;
      }
    }
  });

  if (aliveWolfCount === 0) {
    return "VILLAGE";
  }

  if (aliveWolfCount >= aliveVillagerCount) {
    return "WEREWOLF";
  }

  return null;
}

/** Người thật còn sống và có việc phải làm trong đêm. */
export function humanNightActors(state: WerewolfState): WerewolfPlayer[] {
  return state.players.filter(p => p.alive && !p.isBot && state.secret.roles[p.id] !== "VILLAGER");
}

export function hasActedTonight(state: WerewolfState, playerId: string): boolean {
  const { roles, wolfVotes, seerTarget, guardTarget } = state.secret;
  if (roles[playerId] === "WEREWOLF") return !!wolfVotes?.[playerId] || !packOptions(state).length;
  if (roles[playerId] === "SEER") return !!seerTarget;
  if (roles[playerId] === "BODYGUARD") return !!guardTarget;
  return true;
}

/** Bắt đầu đêm: Sói, Tiên Tri và Bảo Vệ cùng chọn một lúc. */
function startNight(state: WerewolfState) {
  state.phase = "NIGHT";
  // Không còn người thật nào phải chọn thì không bắt mọi người ngồi chờ (đêm đầu lâu hơn để đọc vai)
  const duration = humanNightActors(state).length > 0 ? PHASE_DURATIONS.NIGHT : state.round === 1 ? 12000 : 6000;
  state.phaseEndsAt = Date.now() + duration;
  state.logs.push(`--- Đêm ${state.round}`);
}

/**
 * Transitions the game state to the next phase in the game loop.
 */
export function moveToNextPhase(state: WerewolfState): WerewolfState {
  let nextState = JSON.parse(JSON.stringify(state)) as WerewolfState;
  
  if (nextState.status === "FINISHED") {
    return nextState;
  }

  const currentPhase = nextState.phase;

  if (currentPhase === "ROLE_REVEAL") {
    startNight(nextState);
  }
  else if (isNightPhase(currentPhase)) {
    // Kết thúc đêm -> xử lý toàn bộ hành động cắn/soi/cứu
    nextState = processNightActions(nextState);
    brainAfterNight(nextState);
    nextState.phase = "NIGHT_RESULT";
    nextState.phaseEndsAt = Date.now() + PHASE_DURATIONS.NIGHT_RESULT;
  }
  else if (currentPhase === "NIGHT_RESULT") {
    // Check if game is over
    const winner = checkWinCondition(nextState);
    if (winner) {
      nextState.status = "FINISHED";
      nextState.winner = winner;
      nextState.logs.push(winner === "WEREWOLF" ? "Ma Sói chiếm được làng" : "Dân làng đã tìm ra Ma Sói");
    } else {
      nextState.phase = "DAY_DISCUSSION";
      nextState.phaseEndsAt = Date.now() + discussionTime(nextState);
      nextState.skipTalk = [];
    }
  } 
  else if (currentPhase === "DAY_DISCUSSION") {
    nextState.phase = "DAY_VOTE";
    nextState.phaseEndsAt = Date.now() + PHASE_DURATIONS.DAY_VOTE;
  } 
  else if (currentPhase === "DAY_VOTE") {
    // Process votes
    nextState = processLynchVotes(nextState);
    brainAfterVote(nextState);
    nextState.phase = "DAY_RESULT";
    nextState.phaseEndsAt = Date.now() + verdictTime(nextState.lynch?.ballots.length ?? 0) + 5000;
  } 
  else if (currentPhase === "DAY_RESULT") {
    // Check if game is over
    const winner = checkWinCondition(nextState);
    if (winner) {
      nextState.status = "FINISHED";
      nextState.winner = winner;
      nextState.logs.push(winner === "WEREWOLF" ? "Ma Sói chiếm được làng" : "Dân làng đã tìm ra Ma Sói");
    } else {
      nextState.round += 1;
      startNight(nextState);
    }
  }

  nextState.version += 1;
  return nextState;
}

/** Bot làm phần việc của giai đoạn hiện tại: chọn mục tiêu ban đêm, bỏ phiếu, hoặc nói một câu nếu tới lượt. */
export function tickBots(state: WerewolfState, now = Date.now()): WerewolfState {
  const nextState = JSON.parse(JSON.stringify(state)) as WerewolfState;
  const secret = nextState.secret;

  if (nextState.phase === "DAY_DISCUSSION") botTalk(nextState, now);
  else if (nextState.phase === "DAY_VOTE") castBotVotes(nextState);
  else if (isNightPhase(nextState.phase)) {
    for (const p of nextState.players) {
      if (!p.isBot || !p.alive || hasActedTonight(nextState, p.id)) continue;
      const targetId = botNightTarget(nextState, p);
      if (!targetId) continue;
      const role = secret.roles[p.id];
      if (role === "WEREWOLF") (secret.wolfVotes ??= {})[p.id] = targetId;
      else if (role === "SEER") secret.seerTarget = targetId;
      else if (role === "BODYGUARD") secret.guardTarget = targetId;
    }
    packTalk(nextState, now);
  }
  return nextState;
}

/** Hết giờ: bot chọn, và chọn thay cho người chơi chưa kịp hành động. Gọi trước moveToNextPhase. */
export function completePhaseActions(state: WerewolfState): WerewolfState {
  if (state.phase === "DAY_VOTE") {
    const nextState = tickBots(state);
    nextState.players.forEach(p => {
      if (p.alive && !nextState.votes[p.id]) nextState.votes[p.id] = "ABSTAIN";
    });
    return nextState;
  }
  if (!isNightPhase(state.phase)) return state;

  const nextState = tickBots(state);
  const secret = nextState.secret;
  const alive = nextState.players.filter(p => p.alive);
  alive.forEach(p => {
    if (hasActedTonight(nextState, p.id)) return;
    const others = alive.filter(o => o.id !== p.id);
    const role = secret.roles[p.id];
    // Sói không chọn thì theo ý những con khác (xem packTarget)
    if (role === "SEER" && others.length > 0) {
      secret.seerTarget = (others.find(o => !secret.seerInspections?.[o.id]) ?? others[0]).id;
    } else if (role === "BODYGUARD") {
      // Bốc thăm: chọn theo thứ tự cố định có thể che trúng mọi đêm, ván không bao giờ hết
      const options = alive.filter(o => o.id !== secret.lastGuardTarget);
      secret.guardTarget = options[Math.floor(Math.random() * options.length)].id;
    }
  });
  return nextState;
}

/** Tin nhắn giữa những người đã chết. Bot không đọc, người sống không nhận được. */
export function addDeadChatMessage(state: WerewolfState, sender: { id: string; username: string }, text: string): WerewolfState {
  const now = Date.now();
  const message: ChatMessage = {
    id: `dead_${sender.id}_${now}_${Math.floor(Math.random() * 1000)}`,
    senderId: sender.id,
    senderName: sender.username,
    text,
    timestamp: now,
  };
  return { ...state, deadChat: [...(state.deadChat ?? []), message].slice(-80), version: state.version + 1 };
}
