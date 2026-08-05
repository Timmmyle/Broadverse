import { PlayerRole, GamePhase } from "./types";

export const PHASE_DURATIONS: Record<GamePhase, number> = {
  ROLE_REVEAL: 5000,
  NIGHT_WOLF: 15000,
  NIGHT_SEER: 15000,
  NIGHT_GUARD: 15000,
  NIGHT_RESULT: 8000,
  DAY_DISCUSSION: 45000,
  DAY_VOTE: 20000,
  DAY_RESULT: 10000,
};

export const ROLES_LIST: PlayerRole[] = ["WEREWOLF", "SEER", "BODYGUARD", "VILLAGER"];

export const ELO_REWARDS = {
  WIN: 25,
  LOSE: -15,
};

export const GOLD_EGGS_REWARDS = {
  WIN: 50,
  LOSE: 10,
  MVP_BONUS: 15,
};
