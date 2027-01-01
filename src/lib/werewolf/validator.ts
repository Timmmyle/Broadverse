import { WerewolfState, PlayerRole, NightActionType } from "./types";
import { isNightPhase } from "./constants";

export function validateNightAction(
  playerId: string,
  role: PlayerRole,
  actionType: NightActionType,
  targetId: string,
  state: WerewolfState
): { valid: boolean; error?: string } {
  // Check if player is alive
  const player = state.players.find(p => p.id === playerId);
  if (!player || !player.alive) {
    return { valid: false, error: "Bạn đã bị loại khỏi trò chơi" };
  }

  // Check if target is alive
  const target = state.players.find(p => p.id === targetId);
  if (!target || !target.alive) {
    return { valid: false, error: "Mục tiêu không tồn tại hoặc đã chết" };
  }

  if (!isNightPhase(state.phase)) {
    return { valid: false, error: "Chỉ được hành động vào ban đêm" };
  }
  if (role === "VILLAGER") {
    return { valid: false, error: "Dân làng không có hành động ban đêm" };
  }

  // Role validation
  if (role === "WEREWOLF") {
    if (actionType !== "MARK") return { valid: false, error: "Hành động của Sói không hợp lệ" };
    if (state.secret.roles[targetId] === "WEREWOLF") return { valid: false, error: "Không thể đánh dấu đồng bọn" };
    if (targetId === state.secret.markedTarget) return { valid: false, error: "Người này đêm nay đã bị giết rồi, hãy chọn người khác" };
    return { valid: true };
  }

  if (role === "SEER") {
    const isSeer = state.secret.roles[playerId] === "SEER";
    if (!isSeer) return { valid: false, error: "Bạn không phải là Tiên Tri" };

    if (actionType !== "INSPECT") {
      return { valid: false, error: "Hành động của Tiên Tri không hợp lệ" };
    }

    if (playerId === targetId) {
      return { valid: false, error: "Tiên Tri không thể tự soi chính mình" };
    }

    return { valid: true };
  }

  if (role === "BODYGUARD") {
    const isGuard = state.secret.roles[playerId] === "BODYGUARD";
    if (!isGuard) return { valid: false, error: "Bạn không phải là Bảo Vệ" };

    if (actionType !== "PROTECT") {
      return { valid: false, error: "Hành động của Bảo Vệ không hợp lệ" };
    }

    const lastGuarded = state.secret.lastGuardTarget;
    if (lastGuarded && lastGuarded === targetId) {
      return { valid: false, error: "Không được bảo vệ một người 2 đêm liên tiếp" };
    }

    return { valid: true };
  }

  return { valid: false, error: "Hành động hoặc vai trò không hợp lệ" };
}

export function validateVoteAction(
  playerId: string,
  targetId: string,
  state: WerewolfState
): { valid: boolean; error?: string } {
  const voter = state.players.find(p => p.id === playerId);
  if (!voter || !voter.alive) {
    return { valid: false, error: "Bạn không thể biểu quyết khi đã chết" };
  }

  if (state.phase !== "DAY_VOTE") {
    return { valid: false, error: "Hiện tại không phải lúc biểu quyết treo cổ" };
  }

  if (targetId !== "ABSTAIN") {
    const target = state.players.find(p => p.id === targetId);
    if (!target || !target.alive) {
      return { valid: false, error: "Người bạn vote không hợp lệ hoặc đã chết" };
    }
  }

  return { valid: true };
}
