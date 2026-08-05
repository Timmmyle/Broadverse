import { WerewolfState } from "./types";

/**
 * Resolves the events of the Night phase: werewolf mark/execute, seer inspection, bodyguard protection.
 */
export function processNightActions(state: WerewolfState): WerewolfState {
  const nextState = JSON.parse(JSON.stringify(state)) as WerewolfState;
  const secret = nextState.secret;
  
  if (!secret.seerInspections) {
    secret.seerInspections = {};
  }

  const wolfId = Object.keys(secret.roles).find(k => secret.roles[k] === "WEREWOLF");
  const seerId = Object.keys(secret.roles).find(k => secret.roles[k] === "SEER");
  const guardId = Object.keys(secret.roles).find(k => secret.roles[k] === "BODYGUARD");

  // 1. Process Bodyguard Protection
  // Guard target is registered directly in secret.guardTarget. Keep it as is for computation.
  const guardedTargetId = secret.guardTarget;

  // 2. Process Seer Inspection
  // Seer target is processed. Since Seer performs check, we mark it as inspected.
  // The actual action target is found from state.votes or state.secret.seerTarget. Let's look at secret.seerTarget.
  // Wait, let's store night actions in a temporary object in secret.
  const seerTargetId = (secret as any).seerTarget;
  if (seerTargetId && seerId) {
    secret.seerInspections[seerTargetId] = true;
  }

  // 3. Process Werewolf Mark/Execute/Change
  const wolfAction = (secret as any).wolfAction; // "MARK" | "EXECUTE" | "CHANGE_TARGET"
  const wolfTargetId = (secret as any).wolfTarget;

  if (wolfId && wolfAction && wolfTargetId) {
    if (wolfAction === "MARK") {
      secret.markedTarget = wolfTargetId;
      // Make mark public in player array for morning
      const markedPlayer = nextState.players.find(p => p.id === wolfTargetId);
      if (markedPlayer) {
        markedPlayer.marked = true;
      }
      nextState.logs.push(`Đêm ${nextState.round}: Ma Sói đã đánh dấu một người chơi.`);
    } else if (wolfAction === "EXECUTE") {
      const targetToKillId = secret.markedTarget;
      if (targetToKillId) {
        if (guardedTargetId === targetToKillId) {
          // Protected successfully!
          nextState.logs.push(`Đêm ${nextState.round}: Bảo Vệ đã cứu mạng một người thành công.`);
          // Clear mark
          secret.markedTarget = null;
          const markedPlayer = nextState.players.find(p => p.id === targetToKillId);
          if (markedPlayer) {
            markedPlayer.marked = false;
          }
        } else {
          // Killed!
          const deadPlayer = nextState.players.find(p => p.id === targetToKillId);
          if (deadPlayer) {
            deadPlayer.alive = false;
            deadPlayer.marked = false;
            nextState.logs.push(`Đêm ${nextState.round}: Một người chơi đã bị sát hại.`);
          }
          secret.markedTarget = null;
        }
      }
    } else if (wolfAction === "CHANGE_TARGET") {
      // Clear old mark
      const oldMarkedId = secret.markedTarget;
      if (oldMarkedId) {
        const oldMarkedPlayer = nextState.players.find(p => p.id === oldMarkedId);
        if (oldMarkedPlayer) {
          oldMarkedPlayer.marked = false;
        }
      }
      // Apply new mark
      secret.markedTarget = wolfTargetId;
      const newMarkedPlayer = nextState.players.find(p => p.id === wolfTargetId);
      if (newMarkedPlayer) {
        newMarkedPlayer.marked = true;
      }
      nextState.logs.push(`Đêm ${nextState.round}: Ma Sói đã thay đổi mục tiêu đánh dấu.`);
    }
  } else {
    nextState.logs.push(`Đêm ${nextState.round}: Đêm trôi qua êm đềm, không có động thái nào đáng chú ý.`);
  }

  // Record last guard target for the next night, and clear current guard target
  secret.lastGuardTarget = guardedTargetId;
  secret.guardTarget = null;

  // Clear temporary actions
  delete (secret as any).wolfAction;
  delete (secret as any).wolfTarget;
  delete (secret as any).seerTarget;

  return nextState;
}

/**
 * Resolves the votes of the Day Voting phase: counts votes, executes the person with the most votes.
 */
export function processLynchVotes(state: WerewolfState): WerewolfState {
  const nextState = JSON.parse(JSON.stringify(state)) as WerewolfState;
  const votes = nextState.votes;

  // Count votes
  const voteCounts: Record<string, number> = {};
  let totalVotesCast = 0;

  Object.keys(votes).forEach(voterId => {
    const targetId = votes[voterId];
    if (targetId && targetId !== "ABSTAIN") {
      voteCounts[targetId] = (voteCounts[targetId] || 0) + 1;
      totalVotesCast++;
    }
  });

  if (totalVotesCast === 0) {
    nextState.logs.push(`Ngày ${nextState.round}: Mọi người thống nhất bỏ qua biểu quyết treo cổ.`);
    nextState.votes = {};
    return nextState;
  }

  // Find player with maximum votes
  let maxVotes = 0;
  let targetToLynchId: string | null = null;
  let isTie = false;

  Object.keys(voteCounts).forEach(targetId => {
    const count = voteCounts[targetId];
    if (count > maxVotes) {
      maxVotes = count;
      targetToLynchId = targetId;
      isTie = false;
    } else if (count === maxVotes) {
      isTie = true;
    }
  });

  if (isTie || !targetToLynchId) {
    nextState.logs.push(`Ngày ${nextState.round}: Số phiếu bầu bằng nhau. Không ai bị treo cổ hôm nay.`);
  } else {
    const lynchedPlayer = nextState.players.find(p => p.id === targetToLynchId);
    if (lynchedPlayer) {
      lynchedPlayer.alive = false;
      lynchedPlayer.marked = false;
      
      const role = nextState.secret.roles[lynchedPlayer.id];
      nextState.logs.push(
        `Ngày ${nextState.round}: Biểu quyết kết thúc. ${lynchedPlayer.username} đã bị treo cổ (Vai trò là: ${role === "WEREWOLF" ? "Ma Sói 🐺" : role === "SEER" ? "Tiên Tri 🔮" : role === "BODYGUARD" ? "Bảo Vệ 🛡" : "Dân Làng 👤"}).`
      );

      // If the lynched player was the marked target, remove the mark
      if (nextState.secret.markedTarget === targetToLynchId) {
        nextState.secret.markedTarget = null;
      }
    }
  }

  // Reset votes
  nextState.votes = {};

  return nextState;
}
