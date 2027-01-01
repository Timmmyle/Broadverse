import { PlayerRole, GamePhase, WerewolfState } from "./types";

export const PHASE_DURATIONS: Record<GamePhase, number> = {
  ROLE_REVEAL: 8000,
  NIGHT: 30000,
  NIGHT_WOLF: 25000,
  NIGHT_SEER: 25000,
  NIGHT_GUARD: 25000,
  NIGHT_RESULT: 10000,
  DAY_DISCUSSION: 90000,
  DAY_VOTE: 20000,
  DAY_RESULT: 11000,
};

/** Số người chủ phòng được chọn. Thiếu người thì bot vào thay. */
export const ROOM_SIZES = [6, 7, 8, 9, 10, 11, 12];
export const DEFAULT_SIZE = 8;

/** Số Sói theo số người. Mức 4 người chỉ còn cho phòng ghép ngẫu nhiên và phòng của bản cũ. */
const WOLVES: Record<number, number> = { 4: 1, 6: 2, 7: 2, 8: 2, 9: 2, 10: 3, 11: 3, 12: 3 };
export const wolfCount = (size: number) => WOLVES[size] ?? 1;

export function rolesFor(size: number): PlayerRole[] {
  const roles: PlayerRole[] = [...Array<PlayerRole>(wolfCount(size)).fill("WEREWOLF"), "SEER", "BODYGUARD"];
  while (roles.length < size) roles.push("VILLAGER");
  return roles;
}

type Sized = Pick<WerewolfState, "settings" | "players">;
export const roomSize = (state: Sized) => Math.max(state.settings.size ?? DEFAULT_SIZE, state.players.length);

/** Đông người thì cần nói lâu hơn. Chủ phòng đã chọn thì theo chủ phòng. */
export const discussionTime = (state: Sized) => state.settings.discussionMs ?? (roomSize(state) > 8 ? 120000 : PHASE_DURATIONS.DAY_DISCUSSION);

/** Mở từng lá phiếu: đông người thì mở nhanh hơn, tổng cộng không quá 7 giây. */
export const ballotTime = (count: number) => Math.min(850, 7000 / Math.max(1, count));
export const verdictTime = (count: number) => ballotTime(count) * count + 1500;

export const ELO_REWARDS = {
  WIN: 25,
  LOSE: -15,
};

/** Thời gian thảo luận chủ phòng được chọn. */
export const DISCUSSION_OPTIONS_MS = [30000, 45000, 60000, 90000, 120000, 180000];

export function isNightPhase(phase: string): boolean {
  return phase === "NIGHT" || phase === "NIGHT_WOLF" || phase === "NIGHT_SEER" || phase === "NIGHT_GUARD";
}
