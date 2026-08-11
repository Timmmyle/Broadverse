import { WerewolfState } from "./types";
import { ELO_REWARDS, GOLD_EGGS_REWARDS } from "./constants";

export interface RewardResult {
  playerId: string;
  username: string;
  role: string;
  eloChange: number;
  eggsGained: number;
  isMvp: boolean;
}

/**
 * Calculates ELO and Gold Eggs rewards for all players, and identifies the MVP.
 */
export function calculateRewards(state: WerewolfState): RewardResult[] {
  if (state.status !== "FINISHED" || !state.winner) {
    return [];
  }

  const secret = state.secret;
  const roles = secret?.roles || {};

  // Calculate MVP score for each player
  const mvpScores: Record<string, number> = {};

  state.players.forEach(p => {
    mvpScores[p.id] = 0;

    // Survival points
    if (p.alive) {
      mvpScores[p.id] += 10;
    }

    const role = roles[p.id];

    // Role-specific MVP points
    if (role === "WEREWOLF" && state.winner === "WEREWOLF") {
      // Werewolf MVP points: count executes
      const executeLogsCount = state.logs.filter(log => log.includes("đã bị hành quyết") || log.includes("was executed")).length;
      mvpScores[p.id] += executeLogsCount * 20;
    }

    if (role === "BODYGUARD") {
      // Bodyguard MVP points: count saves
      const saveLogsCount = state.logs.filter(log => log.includes("cứu thành công") || log.includes("protected someone") || log.includes("saved")).length;
      mvpScores[p.id] += saveLogsCount * 30;
    }

    if (role === "SEER") {
      // Seer MVP points: count successful inspections
      const seerInspectionsCount = secret?.seerInspections ? Object.keys(secret.seerInspections).length : 0;
      mvpScores[p.id] += seerInspectionsCount * 10;
    }

    if (role !== "WEREWOLF" && state.winner === "VILLAGE") {
      // Villager MVP points: check if they voted for Werewolf on the final round
      const finalRoundVotes = state.votes || {};
      const wolfId = Object.keys(roles).find(key => roles[key] === "WEREWOLF");
      if (wolfId && finalRoundVotes[p.id] === wolfId) {
        mvpScores[p.id] += 25;
      }
    }
  });

  // Find MVP (highest score)
  let mvpId = "";
  let maxScore = -1;
  state.players.forEach(p => {
    if (mvpScores[p.id] > maxScore) {
      maxScore = mvpScores[p.id];
      mvpId = p.id;
    }
  });

  return state.players.map(p => {
    const role = roles[p.id] || "VILLAGER";
    const isWolf = role === "WEREWOLF";
    const won = (isWolf && state.winner === "WEREWOLF") || (!isWolf && state.winner === "VILLAGE");

    let eloChange = 0;
    let eggsGained = 0;

    if (!p.isBot) {
      eloChange = won ? ELO_REWARDS.WIN : ELO_REWARDS.LOSE;
      if (state.settings?.bet > 0) {
        eggsGained = won ? GOLD_EGGS_REWARDS.WIN : GOLD_EGGS_REWARDS.LOSE;
        if (p.id === mvpId) {
          eggsGained += GOLD_EGGS_REWARDS.MVP_BONUS;
        }
      } else {
        eggsGained = 0;
      }
    }

    return {
      playerId: p.id,
      username: p.username,
      role,
      eloChange,
      eggsGained,
      isMvp: p.id === mvpId,
    };
  });
}
