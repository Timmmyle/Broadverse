/**
 * Ai đang ngồi trong phòng. Bốn người đầu nằm ở bốn cột riêng,
 * người thứ 5 trở đi (chỉ có ở Ma Sói) nằm trong extraPlayerIds.
 */
export interface Seats {
  playerXId: string;
  playerOId: string | null;
  player3Id: string | null;
  player4Id: string | null;
  extraPlayerIds: string[];
}

export function seatedIds(room: Seats): string[] {
  return [room.playerXId, room.playerOId, room.player3Id, room.player4Id, ...room.extraPlayerIds].filter((id): id is string => !!id);
}

/** Dữ liệu để xếp lại chỗ theo đúng thứ tự. Người đầu tiên là chủ phòng. */
export function seatData([first, second, third, fourth, ...rest]: string[]): Seats {
  return { playerXId: first, playerOId: second ?? null, player3Id: third ?? null, player4Id: fourth ?? null, extraPlayerIds: rest };
}

/** Điều kiện Prisma: phòng có ít nhất một trong những người này. */
export function hasPlayer(userIds: string[]) {
  const id = { in: userIds };
  return { OR: [{ playerXId: id }, { playerOId: id }, { player3Id: id }, { player4Id: id }, { extraPlayerIds: { hasSome: userIds } }] };
}
