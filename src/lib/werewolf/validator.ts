import { WerewolfState, PlayerRole } from "./types";

export function validateNightAction(
  playerId: string,
  role: PlayerRole,
  actionType: "MARK" | "EXECUTE" | "CHANGE_TARGET" | "INSPECT" | "PROTECT",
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

  if (role === "WEREWOLF" && state.phase !== "NIGHT_WOLF") {
    return { valid: false, error: "Hiện tại không phải lượt của Ma Sói" };
  }
  if (role === "SEER" && state.phase !== "NIGHT_SEER") {
    return { valid: false, error: "Hiện tại không phải lượt của Tiên Tri" };
  }
  if (role === "BODYGUARD" && state.phase !== "NIGHT_GUARD") {
    return { valid: false, error: "Hiện tại không phải lượt của Bảo Vệ" };
  }
  if (role === "VILLAGER") {
    return { valid: false, error: "Dân làng không có hành động ban đêm" };
  }

  // Role validation
  if (role === "WEREWOLF") {
    const isWolf = state.secret.roles[playerId] === "WEREWOLF";
    if (!isWolf) return { valid: false, error: "Bạn không phải là Ma Sói" };

    const currentMarked = state.secret.markedTarget;
    if (actionType === "MARK") {
      if (currentMarked) {
        return { valid: false, error: "Đã có mục tiêu bị đánh dấu, vui lòng chọn Hành quyết hoặc Đổi mục tiêu" };
      }
      return { valid: true };
    } else if (actionType === "EXECUTE") {
      if (!currentMarked) {
        return { valid: false, error: "Chưa có ai bị đánh dấu để Hành quyết" };
      }
      if (currentMarked !== targetId) {
        return { valid: false, error: "Chỉ được Hành quyết người đã bị đánh dấu" };
      }
      return { valid: true };
    } else if (actionType === "CHANGE_TARGET") {
      if (!currentMarked) {
        return { valid: false, error: "Chưa có mục tiêu cũ để thay đổi" };
      }
      if (currentMarked === targetId) {
        return { valid: false, error: "Mục tiêu mới phải khác mục tiêu đã đánh dấu cũ" };
      }
      return { valid: true };
    }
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
