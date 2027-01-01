import { lockRoom, payStake, type Tx } from "@/lib/dbLock";
import type { GameSettings, WerewolfPlayer, WerewolfState } from "./types";
import { seatData, seatedIds } from "@/lib/roomSeats";
import { roomSize } from "./constants";

export type LobbyProfile = { id: string; username: string; avatarUrl: string | null };

/** Lỗi báo thẳng cho người chơi. Ném ra trong transaction thì mọi thay đổi được hủy. */
export class RoomError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function lobbyPlayer(profile: LobbyProfile, ready = false): WerewolfPlayer {
  return {
    id: profile.id,
    username: profile.username,
    avatar: profile.avatarUrl || "avatar_chicken.png",
    isBot: false,
    alive: true,
    ready,
    marked: false,
  };
}

export function createLobbyState(host: WerewolfPlayer, settings: GameSettings): WerewolfState {
  return {
    version: 1,
    status: "WAITING",
    phase: "LOBBY",
    round: 0,
    phaseEndsAt: 0,
    winner: null,
    players: [host],
    secret: { roles: {}, markedTarget: null, guardTarget: null, lastGuardTarget: null, seerInspections: {} },
    votes: {},
    chat: [],
    logs: [],
    settings,
  };
}

/**
 * Chơi lại cùng nhóm: người bấm đầu tiên tạo phòng mới và làm chủ, những người sau vào đúng phòng đó.
 * Gọi khi đã khóa phòng cũ, nên cả nhóm bấm cùng lúc vẫn chỉ có một phòng mới.
 * Trả về mã phòng mới; mỗi người trả cược của mình lúc vào.
 */
export async function joinRematch(
  tx: Tx,
  old: { wager: number; state: WerewolfState },
  profile: LobbyProfile
): Promise<string> {
  const me = lobbyPlayer(profile, true);
  const pay = async (wager: number) => {
    if (!(await payStake(tx, profile.id, wager))) {
      throw new RoomError(400, `Bạn không đủ ${wager} Trứng để chơi lại với mức cược này`);
    }
  };

  if (old.state.nextRoomId) {
    const nextId = old.state.nextRoomId;
    await lockRoom(tx, nextId);
    const next = await tx.gameRoom.findUnique({ where: { id: nextId } });
    // Phòng mới đã đóng hoặc chơi xong thì tạo phòng khác ở dưới
    if (next && next.status !== "FINISHED") {
      const seated = seatedIds(next);
      if (seated.includes(profile.id)) return nextId;
      if (next.status !== "WAITING") throw new RoomError(400, "Nhóm đã bắt đầu ván mới, bạn chờ ván sau nhé");
      const board = JSON.parse(next.board) as WerewolfState;
      if (seated.length >= roomSize(board)) throw new RoomError(400, "Phòng mới đã đủ người");
      await pay(next.wager);
      board.players.push(me);
      await tx.gameRoom.update({ where: { id: nextId }, data: { ...seatData([...seated, profile.id]), board: JSON.stringify(board) } });
      return nextId;
    }
  }

  const room = await tx.gameRoom.create({
    data: {
      gameType: "WEREWOLF",
      status: "WAITING",
      playerXId: profile.id,
      board: JSON.stringify(createLobbyState(me, { ...old.state.settings, bet: old.wager, mode: "FRIEND" })),
      wager: old.wager,
    },
  });
  await lockRoom(tx, room.id); // gắn mã phòng mới cho sổ Trứng
  await pay(old.wager);
  return room.id;
}
