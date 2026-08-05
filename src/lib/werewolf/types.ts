export type PlayerRole = "WEREWOLF" | "SEER" | "BODYGUARD" | "VILLAGER";

export type GamePhase =
  | "ROLE_REVEAL"
  | "NIGHT_WOLF"
  | "NIGHT_SEER"
  | "NIGHT_GUARD"
  | "NIGHT_RESULT"
  | "DAY_DISCUSSION"
  | "DAY_VOTE"
  | "DAY_RESULT";

export interface WerewolfPlayer {
  id: string;
  username: string;
  avatar: string;
  isBot: boolean;
  alive: boolean;
  ready: boolean;
  marked: boolean;
  role?: PlayerRole | null;
}

export interface BotMemory {
  suspicion: Record<string, number>; // targetPlayerId -> score (0..100)
  trust: Record<string, number>;      // targetPlayerId -> score (0..100)
  claims: Record<string, string>;     // targetPlayerId -> PlayerRole (tự nhận)
}

export interface SecretState {
  roles: Record<string, PlayerRole>;
  markedTarget: string | null;     // ID of the target marked by Werewolf (hidden during night, public in morning)
  guardTarget: string | null;      // ID of target guarded by bodyguard tonight
  lastGuardTarget: string | null;  // ID of target guarded by bodyguard last night
  seerInspections?: Record<string, boolean>; // mapping of inspected targetId -> true
  botMemories?: Record<string, BotMemory>;   // mapping of botId -> BotMemory
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
}

export interface GameSettings {
  bet: number;
  mode: "BOT" | "FRIEND";
}

export interface WerewolfState {
  version: number;
  status: "WAITING" | "PLAYING" | "FINISHED";
  phase: GamePhase | "LOBBY";
  round: number;
  phaseEndsAt: number; // timestamp in ms when current phase ends
  winner: "VILLAGE" | "WEREWOLF" | null;
  players: WerewolfPlayer[];
  secret: SecretState;
  votes: Record<string, string>; // voterId -> targetId / "ABSTAIN"
  chat: ChatMessage[];
  logs: string[];
  settings: GameSettings;
}
