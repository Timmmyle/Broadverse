import type { LineKey } from "./lines";

export type PlayerRole = "WEREWOLF" | "SEER" | "BODYGUARD" | "VILLAGER";

export type GamePhase =
  | "ROLE_REVEAL"
  | "NIGHT"
  // Ba giai đoạn đêm của bản cũ, chỉ còn trong phòng đang chơi dở lúc cập nhật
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
  marked: boolean; // chỉ gửi cho chính người đó và Ma Sói
  mood?: Mood; // tính cách của bot
  role?: PlayerRole | null;
}

export type Mood = "nong" | "dua" | "it" | "logic" | "nhat" | "lanh";

/** [người nói, câu, người được nhắc tới, người thứ hai] */
export type QueuedLine = [string, LineKey, string?, string?];

/** Cuộc trò chuyện của một ngày. */
export interface Talk {
  round: number;
  queue: QueuedLine[]; // câu đáp đang chờ
  plan: { at: number; line: QueuedLine }[]; // câu hẹn trước, tính theo số câu đã nói
  lines: number;
  last: string | null;
  called: boolean; // đã có người hô chốt phiếu
  prio: number; // số câu đáp dành cho người chơi thật
  spoken: Record<string, number>;
  accused: Record<string, string[]>;
  sided: Record<string, string>;
  told: string[];
  accuser: string | null;
  nextAt: number;
  held: number; // đã chờ người chơi gõ bao lâu
  asking: string | null; // người chơi đang được hỏi
}

export interface Brain {
  sus: Record<string, Record<string, number>>; // bot -> người khác -> mức nghi ngờ 0-100
  markClaim: Record<string, number>; // ai khai bị đánh dấu, ở ngày nào
  seerClaim: Record<string, string | null>; // ai tự nhận Tiên Tri, đã tố ai
  used: Record<string, number>; // câu đã nói, để không lặp
  doubters: string[];
  ballots: Ballot[];
  lynched: string | null;
  hits: number; // số đêm bản tin báo soi trúng Sói
  talk: Talk | null;
  pack?: { round: number; queue: { at: number; from: string; text: string }[] }; // lời bot nói riêng với bầy Sói
}

export type NightActionType = "MARK" | "INSPECT" | "PROTECT";

export interface SecretState {
  roles: Record<string, PlayerRole>;
  markedTarget: string | null;     // ID of the target marked by Werewolf (chỉ Sói và người đó biết)
  guardTarget: string | null;      // ID of target guarded by bodyguard tonight
  lastGuardTarget: string | null;  // ID of target guarded by bodyguard last night
  seerInspections?: Record<string, boolean>; // mapping of inspected targetId -> true
  brain?: Brain;
  claims?: Record<string, PlayerRole>; // vai được tự nhận bằng nút bấm
  wolfChat?: ChatMessage[]; // chỉ bầy Sói và người đã chết đọc được
  lastInspect?: { round: number; id: string };
  lastChatTimestamps?: Record<string, number>; // player ID -> timestamp of last chat message
  // Lựa chọn của đêm nay, xóa khi trời sáng
  wolfVotes?: Record<string, string>; // Sói -> người muốn đánh dấu cho đêm mai
  seerTarget?: string;
}

export type ChatTone = "accuse" | "ask" | "trust" | "plain";

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
  round?: number;
  to?: string; // người được nhắc tới
  tone?: ChatTone;
  hot?: boolean; // câu tố gắt
}

/** Bản tin sáng: những gì cả làng được biết sau một đêm. */
export interface DawnNews {
  round: number;
  deaths: string[];
  saved: boolean; // có người được cứu, không nói là ai
  seer: "hit" | "miss" | "none";
  alive: number;
}

export interface Ballot {
  from: string;
  to: string | null;
}

export interface LynchResult {
  id: string | null;
  tie: boolean;
  ballots: Ballot[]; // theo thứ tự mở phiếu
}

export interface GameSettings {
  bet: number;
  mode: "BOT" | "FRIEND" | "RANDOM";
  discussionMs?: number; // chủ phòng chọn, bỏ trống = mặc định
  size?: number; // số người của phòng
}

/** Thay đổi thật của người chơi sau trận, để màn hình kết thúc hiện đúng. */
export interface PlayerResult {
  elo: number;
  eggs: number; // lãi hoặc lỗ so với trước trận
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
  news?: DawnNews;
  lynch?: LynchResult;
  skipTalk?: string[]; // ai muốn bỏ phiếu luôn
  deadChat?: ChatMessage[]; // chỉ người đã chết đọc được
  results?: Record<string, PlayerResult>;
  nextRoomId?: string; // phòng chơi lại cùng nhóm
}
