import { claimOf } from "./brain";
import { PlayerRole, WerewolfState } from "./types";

/** Những gì một người chơi được biết. Bí mật của người khác không có ở đây. */
export type PlayerView = WerewolfState & { myRole: PlayerRole | null; claimRole: PlayerRole | null };

export function serializeStateForPlayer(
  state: WerewolfState,
  playerId: string
): PlayerView {
  // Deep clone state to avoid mutating original
  const serialized = JSON.parse(JSON.stringify(state));
  const secret = serialized.secret;
  
  let myRole: PlayerRole | null = null;
  if (secret && secret.roles) {
    myRole = secret.roles[playerId] || null;
  }

  // Tạo secret đã làm sạch bảo mật tùy thuộc vai trò người chơi
  const sanitizedSecret: any = {};
  if (secret) {
    if (myRole === "WEREWOLF") {
      sanitizedSecret.markedTarget = secret.markedTarget || null;
    }
    if (myRole === "SEER") {
      sanitizedSecret.seerInspections = secret.seerInspections || {};
      sanitizedSecret.lastInspect = secret.lastInspect;
    }
    if (myRole === "BODYGUARD") {
      sanitizedSecret.lastGuardTarget = secret.lastGuardTarget || null;
    }
    // Mỗi vai chỉ biết mình đã chọn gì đêm nay
    if (myRole === "WEREWOLF") {
      sanitizedSecret.wolfVotes = secret.wolfVotes;
      sanitizedSecret.wolfChat = secret.wolfChat;
    }
    if (myRole === "SEER" && secret.seerTarget) sanitizedSecret.seerTarget = secret.seerTarget;
    if (myRole === "BODYGUARD" && secret.guardTarget) sanitizedSecret.guardTarget = secret.guardTarget;
    if (state.status === "FINISHED") {
      sanitizedSecret.roles = secret.roles || {};
      sanitizedSecret.markedTarget = secret.markedTarget || null;
      sanitizedSecret.seerInspections = secret.seerInspections || {};
    }
  }
  serialized.secret = sanitizedSecret;

  // Người đã chết được xem mọi vai và đọc chat riêng. Người sống và người ngoài thì không.
  const me = state.players.find(p => p.id === playerId);
  const isDead = !!me && !me.alive;
  if (!isDead) delete serialized.deadChat;
  if (!me) delete serialized.nextRoomId;

  // Dấu của Sói là bí mật giữa Sói và người bị đánh dấu. Lá phiếu chỉ mở khi hết giờ bỏ phiếu.
  const seesAll = state.status === "FINISHED" || isDead;
  if (seesAll) {
    sanitizedSecret.markedTarget = secret?.markedTarget || null;
    sanitizedSecret.wolfChat = secret?.wolfChat;
  }
  if (state.phase === "DAY_VOTE") serialized.votes = state.votes[playerId] ? { [playerId]: state.votes[playerId] } : {};
  // Nhật ký của phòng tạo từ bản cũ có ghi tên người bị đánh dấu
  if (!seesAll) serialized.logs = serialized.logs.filter((log: string) => !log.includes("đã bị Ma Sói khóa"));

  // Map roles to players list based on permissions
  serialized.players = serialized.players.map((p: any) => {
    // Clone player object without role
    const { role: _, ...playerCopy } = p as any;
    playerCopy.marked = p.marked && (seesAll || p.id === playerId || myRole === "WEREWOLF");

    if (state.status === "FINISHED" || isDead) {
      // Reveal all roles when game is finished, or to players who are already dead
      playerCopy.role = secret?.roles?.[p.id] || null;
    } else {
      // In progress
      if (p.id === playerId) {
        playerCopy.role = myRole;
      }
      
      // If requesting player is the Seer, they should see the roles of players they inspected
      else if (myRole === "SEER" && secret?.seerInspections?.[p.id]) {
        playerCopy.role = secret?.roles?.[p.id] || null;
      }

      // If requesting player is the Werewolf, they should see who the other Werewolves are (if any)
      else if (myRole === "WEREWOLF" && secret?.roles?.[p.id] === "WEREWOLF") {
        playerCopy.role = "WEREWOLF";
      }
      // Otherwise, playerCopy.role is undefined (not set)
    }

    return playerCopy;
  });

  return {
    ...serialized,
    myRole,
    claimRole: myRole ? claimOf(state, playerId) : null,
  };
}
