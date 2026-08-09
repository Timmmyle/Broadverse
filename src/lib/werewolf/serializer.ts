import { WerewolfState, WerewolfPlayer } from "./types";

export function serializeStateForPlayer(
  state: WerewolfState,
  playerId: string
): Omit<WerewolfState, "secret"> & { myRole: string | null } {
  // Deep clone state to avoid mutating original
  const serialized = JSON.parse(JSON.stringify(state));
  const secret = serialized.secret;
  
  let myRole: string | null = null;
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
    }
    if (myRole === "BODYGUARD") {
      sanitizedSecret.lastGuardTarget = secret.lastGuardTarget || null;
    }
    if (state.status === "FINISHED") {
      sanitizedSecret.roles = secret.roles || {};
      sanitizedSecret.markedTarget = secret.markedTarget || null;
      sanitizedSecret.seerInspections = secret.seerInspections || {};
    }
  }
  serialized.secret = sanitizedSecret;

  // Map roles to players list based on permissions
  serialized.players = serialized.players.map((p: any) => {
    // Clone player object without role
    const { role: _, ...playerCopy } = p as any;

    if (state.status === "FINISHED") {
      // Reveal all roles when game is finished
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
  };
}
