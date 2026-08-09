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
export interface QuickChatMetadata {
  category: "SUSPECT" | "TRUST" | "ANALYZE" | "ROLE" | "VOTE" | "LOCK" | "DEFEND";
  action: string;
  targetId?: string;
  targetId2?: string;
  predictedRole?: "SEER" | "BODYGUARD" | "VILLAGER" | "WEREWOLF";
}

export interface RoleClaim {
  round: number;
  role: string;
}

export interface Evidence {
  id: string;
  round: number;
  actorId: string;
  type:
    | "SUSPECT"
    | "STRONGLY_SUSPECT"
    | "ACCUSE"
    | "TRUST"
    | "DEFEND"
    | "VOTE"
    | "CHANGE_VOTE"
    | "ROLE_CLAIM"
    | "ROLE_REJECT"
    | "LOCK_PREDICTION"
    | "KILL_PREDICTION"
    | "SEER_REVEAL"
    | "LOCK_REVEALED"
    | "KILL_REVEALED"
    | "VOTE_REVEALED";
  targetId?: string;
  targetId2?: string;
  predictedRole?: string;
  weight: number;
  result?: {
    correct: boolean;
    actualRole?: string;
  };
}

export interface PlayerBelief {
  suspicion: number;
  trust: number;
  suspicionLevel:
    | "TRUSTED"
    | "WATCHING"
    | "CONSIDERING"
    | "SUSPECTED"
    | "HIGHLY_SUSPECTED";
  roleBelief: {
    werewolf: number;
    seer: number;
    protector: number;
    villager: number;
  };
  confirmedRole?: string;
  evidence: Evidence[];
  claimHistory: RoleClaim[];
}

export interface BotMemory {
  suspicion: Record<string, number>;
  trust: Record<string, number>;
  claims: Record<string, string>;
  silenceCount?: Record<string, number>;
  roleContradictions?: Record<string, boolean>;
  playerBeliefs?: Record<string, PlayerBelief>;
}
export interface SecretState {
  roles: Record<string, PlayerRole>;
  markedTarget: string | null;     // ID of the target marked by Werewolf (hidden during night, public in morning)
  guardTarget: string | null;      // ID of target guarded by bodyguard tonight
  lastGuardTarget: string | null;  // ID of target guarded by bodyguard last night
  seerInspections?: Record<string, boolean>; // mapping of inspected targetId -> true
  botMemories?: Record<string, BotMemory>;   // mapping of botId -> BotMemory
  lastChatTimestamps?: Record<string, number>; // player ID -> timestamp of last chat message
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
  type?: "QUICK_CHAT" | "TEXT";
  metadata?: QuickChatMetadata;
}

export interface GameSettings {
  bet: number;
  mode: "BOT" | "FRIEND" | "RANDOM";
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
