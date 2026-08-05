import { WerewolfState, WerewolfPlayer, PlayerRole, SecretState, ChatMessage } from "./types";
import { PHASE_DURATIONS, ROLES_LIST } from "./constants";
import { processNightActions, processLynchVotes } from "./phase";
import { 
  getBotNightAction, 
  getBotVoteAction, 
  getBotChatMessage,
  updateBotMemoryAfterNight,
  updateBotMemoryAfterChat,
  updateBotMemoryAfterVote
} from "./bot";

/**
 * Initializes a new Werewolf game session with exactly 4 players.
 */
export function initializeGame(
  playersInput: { id: string; username: string; avatar: string; isBot: boolean }[],
  settings: { bet: number; mode: "BOT" | "FRIEND" }
): WerewolfState {
  if (playersInput.length !== 4) {
    throw new Error("Game Ma Sói yêu cầu đúng 4 người chơi");
  }

  // Shuffle roles list
  const roles = [...ROLES_LIST].sort(() => Math.random() - 0.5);

  const players: WerewolfPlayer[] = playersInput.map((p, idx) => ({
    id: p.id,
    username: p.username,
    avatar: p.avatar,
    isBot: p.isBot,
    alive: true,
    ready: false,
    marked: false,
  }));

  const rolesMap: Record<string, PlayerRole> = {};
  players.forEach((p, idx) => {
    rolesMap[p.id] = roles[idx];
  });

  const botMemories: Record<string, any> = {};
  players.forEach((p) => {
    if (p.isBot) {
      const suspicion: Record<string, number> = {};
      const trust: Record<string, number> = {};
      
      players.forEach(other => {
        if (other.id !== p.id) {
          suspicion[other.id] = 30; // khởi điểm trung lập
          trust[other.id] = 30;
        }
      });

      botMemories[p.id] = {
        suspicion,
        trust,
        claims: {}
      };
    }
  });

  const secret: SecretState = {
    roles: rolesMap,
    markedTarget: null,
    guardTarget: null,
    lastGuardTarget: null,
    seerInspections: {},
    botMemories,
  };

  const initialLogs = [
    "Trò chơi bắt đầu! Đang tiến hành phân vai trò bí mật...",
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
    nextState.phase = "NIGHT_WOLF";
    nextState.phaseEndsAt = Date.now() + PHASE_DURATIONS.NIGHT_WOLF;
    nextState.logs.push(`--- ĐÊM ${nextState.round} BẮT ĐẦU ---`);
    nextState.logs.push("Đêm buông xuống... Lượt Ma Sói thức dậy đi săn.");
  } 
  else if (currentPhase === "NIGHT_WOLF") {
    nextState.phase = "NIGHT_SEER";
    nextState.phaseEndsAt = Date.now() + PHASE_DURATIONS.NIGHT_SEER;
    nextState.logs.push("Lượt Tiên Tri thức dậy soi vai trò.");
  }
  else if (currentPhase === "NIGHT_SEER") {
    nextState.phase = "NIGHT_GUARD";
    nextState.phaseEndsAt = Date.now() + PHASE_DURATIONS.NIGHT_GUARD;
    nextState.logs.push("Lượt Bảo Vệ thức dậy che chắn.");
  }
  else if (currentPhase === "NIGHT_GUARD") {
    // Kết thúc đêm -> xử lý toàn bộ hành động cắn/soi/cứu
    nextState = processNightActions(nextState);
    nextState = updateBotMemoryAfterNight(nextState);
    nextState.phase = "NIGHT_RESULT";
    nextState.phaseEndsAt = Date.now() + PHASE_DURATIONS.NIGHT_RESULT;
    nextState.logs.push(`--- BÌNH MINH LÊN (Vòng ${nextState.round}) ---`);
  }
  else if (currentPhase === "NIGHT_RESULT") {
    // Check if game is over
    const winner = checkWinCondition(nextState);
    if (winner) {
      nextState.status = "FINISHED";
      nextState.winner = winner;
      nextState.logs.push(`Trò chơi kết thúc! Phe ${winner === "WEREWOLF" ? "Ma Sói 🐺" : "Dân Làng 👤"} đã giành chiến thắng.`);
    } else {
      nextState.phase = "DAY_DISCUSSION";
      nextState.phaseEndsAt = Date.now() + PHASE_DURATIONS.DAY_DISCUSSION;
      nextState.logs.push(`Mọi người thức dậy. Bắt đầu thời gian thảo luận ban ngày.`);
    }
  } 
  else if (currentPhase === "DAY_DISCUSSION") {
    nextState.phase = "DAY_VOTE";
    nextState.phaseEndsAt = Date.now() + PHASE_DURATIONS.DAY_VOTE;
    nextState.logs.push(`Bắt đầu thời gian bỏ phiếu treo cổ người khả nghi.`);
  } 
  else if (currentPhase === "DAY_VOTE") {
    // Process votes
    nextState = processLynchVotes(nextState);
    nextState = updateBotMemoryAfterVote(nextState);
    nextState.phase = "DAY_RESULT";
    nextState.phaseEndsAt = Date.now() + PHASE_DURATIONS.DAY_RESULT;
  } 
  else if (currentPhase === "DAY_RESULT") {
    // Check if game is over
    const winner = checkWinCondition(nextState);
    if (winner) {
      nextState.status = "FINISHED";
      nextState.winner = winner;
      nextState.logs.push(`Trò chơi kết thúc! Phe ${winner === "WEREWOLF" ? "Ma Sói 🐺" : "Dân Làng 👤"} đã giành chiến thắng.`);
    } else {
      // Tiến tới đêm tiếp theo, bắt đầu bằng lượt Sói
      nextState.round += 1;
      nextState.phase = "NIGHT_WOLF";
      nextState.phaseEndsAt = Date.now() + PHASE_DURATIONS.NIGHT_WOLF;
      nextState.logs.push(`--- ĐÊM ${nextState.round} BẮT ĐẦU ---`);
      nextState.logs.push("Đêm buông xuống... Lượt Ma Sói thức dậy đi săn.");
    }
  }

  nextState.version += 1;
  return nextState;
}

/**
 * Automates actions for all alive bots in the current phase.
 */
export function tickBots(state: WerewolfState): WerewolfState {
  const nextState = JSON.parse(JSON.stringify(state)) as WerewolfState;
  const secret = nextState.secret;

  nextState.players.forEach(p => {
    if (!p.isBot || !p.alive) return;

    const role = secret.roles[p.id];

    if (nextState.phase === "NIGHT_WOLF" && role === "WEREWOLF") {
      const botNight = getBotNightAction(p.id, nextState, role);
      if (botNight.actionType && botNight.targetId) {
        (secret as any).wolfAction = botNight.actionType;
        (secret as any).wolfTarget = botNight.targetId;
      }
    } 
    else if (nextState.phase === "NIGHT_SEER" && role === "SEER") {
      const botNight = getBotNightAction(p.id, nextState, role);
      if (botNight.actionType && botNight.targetId) {
        (secret as any).seerTarget = botNight.targetId;
      }
    }
    else if (nextState.phase === "NIGHT_GUARD" && role === "BODYGUARD") {
      const botNight = getBotNightAction(p.id, nextState, role);
      if (botNight.actionType && botNight.targetId) {
        secret.guardTarget = botNight.targetId;
      }
    } 
    else if (nextState.phase === "DAY_VOTE") {
      // If bot hasn't voted yet
      if (!nextState.votes[p.id]) {
        nextState.votes[p.id] = getBotVoteAction(p.id, nextState, role);
      }
    } 
    else if (nextState.phase === "DAY_DISCUSSION") {
      // Small probability (e.g. 8%) of sending a chat message on each tick check
      if (Math.random() < 0.08) {
        const text = getBotChatMessage(p.id, nextState, role);
        if (text) {
          const chatMsg: ChatMessage = {
            id: `msg_bot_${p.id}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
            senderId: p.id,
            senderName: p.username,
            text,
            timestamp: Date.now(),
          };
          nextState.chat.push(chatMsg);
          // Keep chat array length limited to avoid storage bloat
          if (nextState.chat.length > 80) {
            nextState.chat.shift();
          }
        }
      }
    }
  });

  return nextState;
}

/**
 * Appends a new chat message to the room.
 */
export function addChatMessage(
  state: WerewolfState,
  senderId: string,
  senderName: string,
  text: string
): WerewolfState {
  const nextState = JSON.parse(JSON.stringify(state)) as WerewolfState;
  const chatMsg: ChatMessage = {
    id: `msg_${senderId}_${Date.now()}`,
    senderId,
    senderName,
    text,
    timestamp: Date.now(),
  };

  nextState.chat.push(chatMsg);
  
  // Truncate
  if (nextState.chat.length > 80) {
    nextState.chat.shift();
  }

  // Cập nhật bộ nhớ suy luận của các Bot AI dựa trên tin nhắn chat
  const updatedState = updateBotMemoryAfterChat(nextState, chatMsg);

  updatedState.version += 1;
  return updatedState;
}
