import { WerewolfState, ChatMessage, Evidence, QuickChatMetadata, PlayerBelief, BotMemory, PlayerRole } from "./types";

export function getSuspicionLevel(score: number): PlayerBelief["suspicionLevel"] {
  if (score <= 19) return "TRUSTED";
  if (score <= 39) return "WATCHING";
  if (score <= 59) return "CONSIDERING";
  if (score <= 79) return "SUSPECTED";
  return "HIGHLY_SUSPECTED";
}

export function getEvidenceWeight(action: string): number {
  switch (action) {
    case "ACCUSE":
    case "SEER_REVEAL":
      return 10;
    case "STRONGLY_SUSPECT":
      return 8;
    case "ROLE_CLAIM":
    case "ROLE_REJECT":
      return 6;
    case "SUSPECT":
    case "TRUST":
    case "DEFEND":
    case "LOCK_PREDICTION":
      return 4;
    default:
      return 2;
  }
}

/**
 * Initializes the new playerBeliefs structure inside BotMemory if not already present.
 */
export function initializeBotBeliefs(memory: BotMemory, players: { id: string }[]) {
  if (!memory.playerBeliefs) {
    memory.playerBeliefs = {};
  }
  players.forEach(p => {
    if (!memory.playerBeliefs![p.id]) {
      memory.playerBeliefs![p.id] = {
        suspicion: memory.suspicion[p.id] ?? 30,
        trust: memory.trust[p.id] ?? 30,
        suspicionLevel: "CONSIDERING",
        roleBelief: {
          werewolf: 25,
          seer: 25,
          protector: 25,
          villager: 25
        },
        evidence: [],
        claimHistory: []
      };
      memory.playerBeliefs![p.id].suspicionLevel = getSuspicionLevel(memory.playerBeliefs![p.id].suspicion);
    }
  });
}

/**
 * Analyzes a single piece of evidence from the perspective of a specific Bot.
 */
export function analyzeEvidence(
  botId: string,
  botRole: PlayerRole,
  actorId: string,
  evidence: Evidence,
  memory: BotMemory,
  players: { id: string }[],
  secretRoles: Record<string, PlayerRole>,
  seerInspections: Record<string, boolean> = {},
  markedTarget: string | null = null
) {
  initializeBotBeliefs(memory, players);

  const beliefActor = memory.playerBeliefs![actorId];
  if (!beliefActor) return;

  const targetId = evidence.targetId;
  const beliefTarget = targetId ? memory.playerBeliefs![targetId] : null;

  // Helpers to resolve if a role is confirmed to this Bot
  const isTargetRealWolf = targetId ? (secretRoles[targetId] === "WEREWOLF") : false;
  const isTargetRealGood = targetId ? (secretRoles[targetId] !== "WEREWOLF") : false;

  const isConfirmedWolfToBot = (tid: string) => {
    if (botRole === "WEREWOLF" && secretRoles[tid] === "WEREWOLF") return true;
    if (botRole === "SEER" && seerInspections[tid] && secretRoles[tid] === "WEREWOLF") return true;
    if (memory.playerBeliefs?.[tid]?.confirmedRole === "WEREWOLF") return true;
    return false;
  };

  const isConfirmedGoodToBot = (tid: string) => {
    if (botRole === "WEREWOLF" && secretRoles[tid] !== "WEREWOLF") return true;
    if (botRole === "SEER" && seerInspections[tid] && secretRoles[tid] !== "WEREWOLF") return true;
    if (memory.playerBeliefs?.[tid]?.confirmedRole && memory.playerBeliefs?.[tid]?.confirmedRole !== "WEREWOLF") return true;
    return false;
  };

  switch (evidence.type) {
    case "SUSPECT":
    case "STRONGLY_SUSPECT":
    case "ACCUSE": {
      if (!targetId || !beliefTarget) break;
      const multiplier = evidence.type === "ACCUSE" ? 2.5 : (evidence.type === "STRONGLY_SUSPECT" ? 1.8 : 1.0);

      // 1. Perspective of Werewolf Bot
      if (botRole === "WEREWOLF") {
        if (isTargetRealWolf) {
          // Actor is attacking a fellow werewolf! Threat level increases!
          beliefActor.suspicion = Math.min(100, beliefActor.suspicion + 15 * multiplier);
          beliefActor.trust = Math.max(0, beliefActor.trust - 10 * multiplier);
        } else {
          // Actor is accusing a good player. Werewolf likes this, but doesn't necessarily trust them.
          beliefActor.trust = Math.min(100, beliefActor.trust + 2 * multiplier);
        }
      }
      // 2. Perspective of Seer Bot
      else if (botRole === "SEER") {
        if (isConfirmedWolfToBot(targetId)) {
          // Actor is accusing the real Wolf! Good job!
          beliefActor.trust = Math.min(100, beliefActor.trust + 10 * multiplier);
          beliefActor.suspicion = Math.max(0, beliefActor.suspicion - 8 * multiplier);
        } else if (isConfirmedGoodToBot(targetId)) {
          // Actor is attacking someone Seer knows is Good! Very suspicious.
          beliefActor.suspicion = Math.min(100, beliefActor.suspicion + 12 * multiplier);
          beliefActor.trust = Math.max(0, beliefActor.trust - 10 * multiplier);
        }
      }
      // 3. Perspective of Villager / Protector
      else {
        if (isConfirmedWolfToBot(targetId)) {
          beliefActor.trust = Math.min(100, beliefActor.trust + 8 * multiplier);
          beliefActor.suspicion = Math.max(0, beliefActor.suspicion - 6 * multiplier);
        } else if (isConfirmedGoodToBot(targetId)) {
          beliefActor.suspicion = Math.min(100, beliefActor.suspicion + 6 * multiplier);
        }
      }

      // Update role probabilities in roleBelief
      beliefTarget.roleBelief.werewolf = Math.min(100, beliefTarget.roleBelief.werewolf + 10 * multiplier);
      beliefTarget.roleBelief.villager = Math.max(0, beliefTarget.roleBelief.villager - 5 * multiplier);
      break;
    }

    case "TRUST":
    case "DEFEND": {
      if (!targetId || !beliefTarget) break;
      const multiplier = evidence.type === "DEFEND" ? 1.5 : 1.0;

      if (botRole === "WEREWOLF") {
        if (isTargetRealWolf) {
          // Actor defending wolf teammate
          beliefActor.trust = Math.min(100, beliefActor.trust + 5 * multiplier);
        } else {
          beliefActor.suspicion = Math.min(100, beliefActor.suspicion + 2 * multiplier);
        }
      } else {
        if (isConfirmedWolfToBot(targetId)) {
          // Actor is defending a confirmed wolf!
          beliefActor.suspicion = Math.min(100, beliefActor.suspicion + 15 * multiplier);
          beliefActor.trust = Math.max(0, beliefActor.trust - 15 * multiplier);
        } else if (isConfirmedGoodToBot(targetId)) {
          // Actor is defending a confirmed good player
          beliefActor.trust = Math.min(100, beliefActor.trust + 4 * multiplier);
          beliefActor.suspicion = Math.max(0, beliefActor.suspicion - 4 * multiplier);
        }
      }

      // Adjust role probability
      beliefTarget.roleBelief.werewolf = Math.max(0, beliefTarget.roleBelief.werewolf - 5 * multiplier);
      beliefTarget.roleBelief.seer = Math.min(100, beliefTarget.roleBelief.seer + 2 * multiplier);
      beliefTarget.roleBelief.protector = Math.min(100, beliefTarget.roleBelief.protector + 2 * multiplier);
      break;
    }

    case "ROLE_CLAIM": {
      const claimedRole = evidence.predictedRole as PlayerRole;
      if (!claimedRole) break;

      // Track claim history
      if (!beliefActor.claimHistory.some(ch => ch.role === claimedRole)) {
        beliefActor.claimHistory.push({ round: evidence.round, role: claimedRole });
      }
      memory.claims[actorId] = claimedRole;

      if (claimedRole === botRole) {
        // Counterclaim! Actor is claiming Bot's role.
        beliefActor.suspicion = 100;
        beliefActor.trust = 0;
        beliefActor.confirmedRole = "WEREWOLF"; // Bot knows A is werewolf (or a liar)
      } else {
        // Check for conflicts
        const otherClaimer = Object.keys(memory.claims).find(id => id !== actorId && memory.claims[id] === claimedRole);
        if (otherClaimer) {
          // SEER_CLAIM_CONFLICT or similar
          const otherBelief = memory.playerBeliefs![otherClaimer];
          beliefActor.suspicion = Math.max(70, beliefActor.suspicion);
          beliefActor.trust = Math.min(20, beliefActor.trust);
          if (otherBelief) {
            otherBelief.suspicion = Math.max(70, otherBelief.suspicion);
            otherBelief.trust = Math.min(20, otherBelief.trust);
          }
        } else {
          // Increase role probability for claimed role
          if (claimedRole === "SEER") {
            beliefActor.roleBelief.seer = 80;
            beliefActor.roleBelief.werewolf = Math.max(0, beliefActor.roleBelief.werewolf - 15);
          } else if (claimedRole === "BODYGUARD") {
            beliefActor.roleBelief.protector = 80;
            beliefActor.roleBelief.werewolf = Math.max(0, beliefActor.roleBelief.werewolf - 15);
          }
        }
      }
      break;
    }

    case "ROLE_REJECT": {
      if (!targetId || !beliefTarget) break;
      // Actor claims target is NOT a certain role
      const rejectedRole = evidence.predictedRole;
      if (rejectedRole === "SEER") {
        beliefTarget.roleBelief.seer = Math.max(10, beliefTarget.roleBelief.seer - 30);
      } else if (rejectedRole === "PROTECTOR") {
        beliefTarget.roleBelief.protector = Math.max(10, beliefTarget.roleBelief.protector - 30);
      }
      break;
    }

    case "SEER_REVEAL": {
      // Actor claims to be Seer and reveals a Wolf target
      if (!targetId) break;
      memory.claims[actorId] = "SEER";
      beliefActor.roleBelief.seer = 90;
      
      if (botRole === "SEER") {
        // Fake seer!
        beliefActor.suspicion = 100;
        beliefActor.trust = 0;
      } else {
        // If target is indeed real wolf
        const beliefTarget = memory.playerBeliefs![targetId];
        if (beliefTarget) {
          beliefTarget.suspicion = Math.min(100, beliefTarget.suspicion + 40);
        }
      }
      break;
    }

    case "LOCK_PREDICTION": {
      if (!targetId || !beliefTarget) break;
      const predictedRole = evidence.predictedRole;
      if (predictedRole) {
        if (predictedRole === "SEER") {
          beliefTarget.roleBelief.seer = Math.min(100, beliefTarget.roleBelief.seer + 10);
        } else if (predictedRole === "PROTECTOR") {
          beliefTarget.roleBelief.protector = Math.min(100, beliefTarget.roleBelief.protector + 10);
        } else if (predictedRole === "VILLAGER") {
          beliefTarget.roleBelief.villager = Math.min(100, beliefTarget.roleBelief.villager + 10);
        }
      }
      break;
    }

    case "LOCK_REVEALED": {
      if (!targetId || !beliefTarget) break;
      beliefTarget.roleBelief.seer = Math.min(100, beliefTarget.roleBelief.seer + 10);
      beliefTarget.roleBelief.protector = Math.min(100, beliefTarget.roleBelief.protector + 6);
      beliefTarget.roleBelief.villager = Math.min(100, beliefTarget.roleBelief.villager + 2);
      break;
    }
  }

  // Bound scores and update levels
  beliefActor.suspicion = Math.max(0, Math.min(100, beliefActor.suspicion));
  beliefActor.trust = Math.max(0, Math.min(100, beliefActor.trust));
  beliefActor.suspicionLevel = getSuspicionLevel(beliefActor.suspicion);
  memory.suspicion[actorId] = beliefActor.suspicion;
  memory.trust[actorId] = beliefActor.trust;

  if (targetId && beliefTarget) {
    beliefTarget.suspicion = Math.max(0, Math.min(100, beliefTarget.suspicion));
    beliefTarget.trust = Math.max(0, Math.min(100, beliefTarget.trust));
    beliefTarget.suspicionLevel = getSuspicionLevel(beliefTarget.suspicion);
    memory.suspicion[targetId] = beliefTarget.suspicion;
    memory.trust[targetId] = beliefTarget.trust;
  }
}

/**
 * Creates an Evidence log entry and pushes it to all bots in the state, then runs analysis.
 */
export function createAndProcessEvidence(
  state: WerewolfState,
  actorId: string,
  metadata: QuickChatMetadata
): WerewolfState {
  const nextState = JSON.parse(JSON.stringify(state)) as WerewolfState;
  const secret = nextState.secret;
  if (!secret.botMemories) return nextState;

  const evidence: Evidence = {
    id: `ev_${actorId}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    round: nextState.round,
    actorId,
    type: metadata.action as any,
    targetId: metadata.targetId,
    targetId2: metadata.targetId2,
    predictedRole: metadata.predictedRole,
    weight: getEvidenceWeight(metadata.action),
  };

  // Push evidence to all bots
  nextState.players.forEach(bot => {
    if (!bot.isBot || !bot.alive) return;
    const memory = secret.botMemories?.[bot.id];
    if (!memory) return;

    initializeBotBeliefs(memory, nextState.players);
    
    const beliefActor = memory.playerBeliefs?.[actorId];
    if (beliefActor) {
      beliefActor.evidence.push(evidence);
      if (beliefActor.evidence.length > 20) beliefActor.evidence.shift();
    }

    // Run analysis
    analyzeEvidence(
      bot.id,
      secret.roles[bot.id],
      actorId,
      evidence,
      memory,
      nextState.players,
      secret.roles,
      secret.seerInspections || {},
      secret.markedTarget
    );
  });

  return nextState;
}

/**
 * Handles Lock prediction resolution at dawn (Night results phase transition).
 */
export function resolveLockPredictions(state: WerewolfState): WerewolfState {
  const nextState = JSON.parse(JSON.stringify(state)) as WerewolfState;
  const secret = nextState.secret;
  if (!secret.botMemories) return nextState;

  const markedId = secret.markedTarget;
  if (!markedId) return nextState;

  nextState.players.forEach(bot => {
    if (!bot.isBot || !bot.alive) return;
    const memory = secret.botMemories?.[bot.id];
    if (!memory || !memory.playerBeliefs) return;

    Object.keys(memory.playerBeliefs).forEach(actorId => {
      const belief = memory.playerBeliefs![actorId];
      const lockPredictions = belief.evidence.filter(
        ev => ev.round === nextState.round && ev.type === "LOCK_PREDICTION"
      );

      lockPredictions.forEach(pred => {
        const targetId = pred.targetId;
        const predictedRole = pred.predictedRole;
        if (!targetId || !predictedRole) return;

        const actualRole = secret.roles[targetId];
        const isTargetKilled = !nextState.players.find(p => p.id === targetId)?.alive;

        if (isTargetKilled && actualRole === predictedRole) {
          belief.trust = Math.min(100, belief.trust + 8);
          pred.result = { correct: true, actualRole };
        } else if (isTargetKilled) {
          belief.suspicion = Math.min(100, belief.suspicion + 2);
          pred.result = { correct: false, actualRole };
        } else {
          belief.suspicion = Math.min(100, belief.suspicion + 1);
          pred.result = { correct: false, actualRole };
        }
        belief.suspicionLevel = getSuspicionLevel(belief.suspicion);
        memory.suspicion[actorId] = belief.suspicion;
        memory.trust[actorId] = belief.trust;
      });
    });
  });

  return nextState;
}
