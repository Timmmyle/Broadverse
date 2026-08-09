import { WerewolfPlayer, PlayerRole, WerewolfState, ChatMessage, QuickChatMetadata, Evidence } from "./types";
import { initializeBotBeliefs, analyzeEvidence } from "./evidence";

// Vietnamese AI message templates
export const BOT_CHAT_TEMPLATES = {
  GREETINGS: [
    "Chào mọi người nhé, chúc may mắn!",
    "Game này căng đây, hy vọng thắng.",
    "Lại ma sói à, kịch tính đấy!",
    "Chào cả nhà, mong phe dân thắng nhé.",
    "Lại chuẩn bị cân não rồi đây."
  ],
  MARKED_REACT: [
    "Ủa, có vết cắn kìa!",
    "Người bị đánh dấu rồi kìa mọi người ơi.",
    "Ai bị đánh dấu thế kia?",
    "Sói bắt đầu hành động rồi đấy.",
    "Đêm qua có điềm rồi, cẩn thận nhé.",
    "Lo bảo vệ người bị mark đi Bảo vệ ơi!"
  ],
  DEATH_REACT: [
    "Trời ơi, có người chết rồi!",
    "Bay màu nhanh thế, tiếc quá.",
    "Mất đi đồng đội rồi...",
    "Sói cắn chuẩn thế, ác thật.",
    "Ai chết vậy? Ôi không!",
    "Phải tìm ra Sói trả thù thôi."
  ],
  SAVED_REACT: [
    "Không ai chết! Bảo vệ làm tốt quá!",
    "Cứu thành công rồi, tuyệt vời!",
    "Bảo vệ đỉnh thật sự, đoán trúng tim đen Sói.",
    "Đêm bình yên, Bảo Vệ gánh team rồi.",
    "Sói cay lắm đây haha."
  ],
  ACCUSATIONS: [
    "Tôi thấy {name} cứ im lặng thế nào ấy, đáng nghi.",
    "Tôi nghi ngờ {name} nhất.",
    "Tôi nghĩ {name} là Sói, mọi người xem thế nào.",
    "{name} nãy giờ giải thích hơi gượng nha.",
    "Vote {name} đi mọi người, nghi lắm.",
    "Nhìn {name} giống Sói lắm."
  ],
  DEFENDING: [
    "Tôi là dân làng chính hiệu mà, oan quá!",
    "Đừng vote tôi, phí một phiếu của phe dân đấy.",
    "Sao mọi người lại nghi tôi nhỉ?",
    "Tôi thề tôi là người tốt!",
    "Ủa tôi có làm gì đâu mà mọi người vote dữ vậy?",
    "Nhìn tôi giống Sói chỗ nào?"
  ],
  SEER_HINTS_WOLF: [
    "Tôi linh cảm {name} có gì đó mờ ám lắm.",
    "Mọi người có thấy {name} hơi lạ không?",
    "Theo trực giác của tôi thì {name} không phải dân thường đâu.",
    "Tôi tin chắc {name} có vấn đề, vote thử xem.",
    "Tập trung chú ý vào {name} đi mọi người."
  ],
  SEER_HINTS_VILLAGER: [
    "Tôi cảm giác {name} khá an toàn đấy.",
    "Tôi nghĩ {name} là phe mình thôi, tin được.",
    "Tôi thấy {name} nói chuyện rất hợp lý, chắc chắn không phải Sói.",
    "Đừng vote {name}, người này phe dân đấy.",
    "Mọi người nên tin tưởng {name}."
  ],
  BODYGUARD_HINTS: [
    "Đêm qua tôi nghĩ tôi đoán đúng hướng Sói đi rồi.",
    "Bảo vệ cứu đúng người bị mark rồi nha.",
    "Bảo vệ vẫn đang làm tốt nhiệm vụ ẩn giấu.",
    "Phe dân cố lên, Bảo vệ sẽ che chở."
  ],
  VILLAGER_DISCUSS: [
    "Mọi người nghĩ sao? Ai khả nghi nhất?",
    "Tôi chưa chắc chắn lắm, cần thêm thông tin.",
    "Có ai có thông tin gì chưa?",
    "Đừng vote bừa nha, dễ trúng dân làng lắm.",
    "Đồng đội ơi, có ai soi được gì không?"
  ]
};

/**
 * Gets a random bot message based on current game state and bot's secret role.
 */
export function getBotChatMessage(
  botId: string,
  state: WerewolfState,
  botRole: PlayerRole
): { text: string; metadata?: QuickChatMetadata } | null {
  const botPlayer = state.players.find(p => p.id === botId);
  if (!botPlayer || !botPlayer.alive) return null;

  const alivePlayers = state.players.filter(p => p.alive && p.id !== botId);
  if (alivePlayers.length === 0) return null;

  const randomPlayer = alivePlayers[Math.floor(Math.random() * alivePlayers.length)];
  const randomPlayerName = randomPlayer ? randomPlayer.username : "ai đó";

  // Chỉ chat trong phase DAY_DISCUSSION
  if (state.phase !== "DAY_DISCUSSION") {
    return null;
  }

  const secret = state.secret;
  const memory = secret.botMemories?.[botId];

  // A. KIỂM TRA PHẢN HỒI KHI BỊ TỐ CÁO (Self-Defense & Rebuttals)
  const recentChats = state.chat.slice(-4);
  const normalizedMyName = normalizeVietnamese(botPlayer.username);
  
  let accuserMsg = recentChats.find(msg => {
    if (msg.senderId === botId) return false;
    const normText = normalizeVietnamese(msg.text);
    return normText.includes(normalizedMyName) && (normText.includes("la soi") || normText.includes("nghi") || normText.includes("vote") || normText.includes("treo"));
  });

  if (accuserMsg) {
    const accuser = state.players.find(p => p.id === accuserMsg.senderId);
    const accuserName = accuser ? accuser.username : "Người kia";
    const shouldClaim = Math.random() < 0.8;

    if (botRole === "WEREWOLF") {
      if (shouldClaim && Math.random() < 0.5) {
        const innocent = alivePlayers.find(p => secret.roles[p.id] !== "WEREWOLF");
        const targetToFrame = innocent ? innocent.username : accuserName;
        const targetId = innocent ? innocent.id : accuserMsg.senderId;
        return {
          text: `Không, chính tôi mới là Tiên Tri thực sự! Tôi đã soi ${targetToFrame} và họ là Ma Sói 🐺! Mọi người đừng tin ${accuserName}, vote treo ${targetToFrame} đi!`,
          metadata: { category: "ROLE", action: "ROLE_CLAIM", predictedRole: "SEER" } as QuickChatMetadata
        };
      }
      return {
        text: `Tôi là Dân thường tốt 100%! ${accuserName} đang vô cớ vu khống tôi để lôi kéo vote lung tung, mọi người đừng tin hắn!`,
        metadata: { category: "DEFEND", action: "DEFEND" } as QuickChatMetadata
      };
    }
    else if (botRole === "SEER") {
      return {
        text: `Tôi chính là Tiên Tri thực sự đây! Mọi người đừng nghe ${accuserName} lôi kéo. Tôi khuyên mọi người hãy tin tôi!`,
        metadata: { category: "ROLE", action: "ROLE_CLAIM", predictedRole: "SEER" } as QuickChatMetadata
      };
    }
    else if (botRole === "BODYGUARD") {
      return {
        text: `Tôi là Bảo Vệ! Tôi khuyên mọi người đừng vote treo tôi hôm nay, Dân làng sẽ mất sự che chở đêm nay đấy!`,
        metadata: { category: "ROLE", action: "ROLE_CLAIM", predictedRole: "BODYGUARD" } as QuickChatMetadata
      };
    }
    else {
      return {
        text: `Tôi chỉ là Dân thường tốt đang cố gắng tìm Sói thôi. ${accuserName} cố tình đổ tội cho tôi rất khả nghi, có khi chính hắn mới là Sói!`,
        metadata: { category: "DEFEND", action: "DEFEND", targetId: accuserMsg.senderId } as QuickChatMetadata
      };
    }
  }

  // B. TIÊN TRI CHỦ ĐỘNG TỐ CÁO (Aggressive Seer Reveal)
  if (botRole === "SEER") {
    const wolfId = Object.keys(secret.roles).find(
      id => secret.roles[id] === "WEREWOLF" && secret.seerInspections?.[id] && state.players.find(p => p.id === id)?.alive
    );

    if (wolfId) {
      const wolfPlayer = state.players.find(p => p.id === wolfId);
      if (wolfPlayer) {
        if (Math.random() < 0.8) {
          return {
            text: `Tôi chính là Tiên Tri thật đây! Tôi đã soi ${wolfPlayer.username} và phát hiện hắn chính là Ma Sói 🐺! Mọi người cùng vote treo ${wolfPlayer.username} hôm nay!`,
            metadata: { category: "ROLE", action: "SEER_REVEAL", targetId: wolfPlayer.id } as QuickChatMetadata
          };
        } else {
          return {
            text: `Tôi tin chắc 100% ${wolfPlayer.username} là Ma Sói, tôi đã kiểm tra kỹ rồi. Mọi người vote theo tôi!`,
            metadata: { category: "SUSPECT", action: "ACCUSE", targetId: wolfPlayer.id } as QuickChatMetadata
          };
        }
      }
    }

    const innocentId = Object.keys(secret.roles).find(
      id => secret.roles[id] !== "WEREWOLF" && secret.seerInspections?.[id] && state.players.find(p => p.id === id)?.alive && id !== botId
    );
    if (innocentId && Math.random() < 0.4) {
      const innocentPlayer = state.players.find(p => p.id === innocentId);
      if (innocentPlayer) {
        return {
          text: `Đêm qua tôi làm Tiên Tri và soi ${innocentPlayer.username} rồi, người này hoàn toàn trong sạch phe Dân nhé!`,
          metadata: { category: "TRUST", action: "TRUST", targetId: innocentPlayer.id } as QuickChatMetadata
        };
      }
    }
  }

  // C. MA SÓI GIẢ DANH & TUNG HỎA MÙ (Werewolf Deception)
  if (botRole === "WEREWOLF") {
    const rand = Math.random();
    if (rand < 0.2) {
      const innocent = alivePlayers.filter(p => secret.roles[p.id] !== "WEREWOLF");
      if (innocent.length > 0) {
        const fakeTarget = innocent[Math.floor(Math.random() * innocent.length)];
        return {
          text: `Tôi chính là Tiên Tri! Tôi soi ${fakeTarget.username} đêm qua là Ma Sói 🐺. Biểu quyết treo cổ hắn hôm nay thôi mọi người!`,
          metadata: { category: "ROLE", action: "ROLE_CLAIM", predictedRole: "SEER" } as QuickChatMetadata
        };
      }
    } else if (rand < 0.4) {
      const fakeTarget = alivePlayers[Math.floor(Math.random() * alivePlayers.length)];
      return {
        text: `Tôi là Bảo Vệ đây, tối qua tôi đã cứu ${fakeTarget.username} thành công nên đêm qua không có ai chết cả!`,
        metadata: { category: "ROLE", action: "ROLE_CLAIM", predictedRole: "BODYGUARD" } as QuickChatMetadata
      };
    }
  }

  // D. BẢO VỆ CHIA SẺ THÔNG TIN (Guard Info Sharing)
  if (botRole === "BODYGUARD") {
    const lastGuardedId = secret.lastGuardTarget;
    const guardedPlayer = lastGuardedId ? state.players.find(p => p.id === lastGuardedId) : null;
    if (guardedPlayer && guardedPlayer.alive && Math.random() < 0.5) {
      return {
        text: `Tối qua tôi làm Bảo Vệ đã che chắn cho ${guardedPlayer.username} nha, người này tạm thời rất an toàn!`,
        metadata: { category: "TRUST", action: "TRUST", targetId: guardedPlayer.id } as QuickChatMetadata
      };
    }
  }

  // E. CÁC CÂU CHAT THẢO LUẬN CHUNG THEO ROLE / NGỮ CẢNH
  const seerClaimants = Object.keys(memory?.claims || {}).filter(id => memory?.claims[id] === "SEER" && state.players.find(p => p.id === id)?.alive);
  if (seerClaimants.length > 1 && Math.random() < 0.6) {
    const names = seerClaimants.map(id => state.players.find(p => p.id === id)?.username).join(" và ");
    return {
      text: `Hiện tại cả ${names} đều nhận là Tiên Tri. Chắc chắn có một kẻ giả mạo là Sói!`,
      metadata: { category: "ANALYZE", action: "ROLE_REJECT", targetId: seerClaimants[0], predictedRole: "SEER" } as QuickChatMetadata
    };
  }

  if (botRole === "SEER") {
    const templates = [
      { text: "Tôi là Tiên Tri, đêm nay tôi nên soi ai đây mọi người?", metadata: { category: "ROLE", action: "ROLE_CLAIM", predictedRole: "SEER" } as QuickChatMetadata },
      { text: `Tôi thấy ${randomPlayerName} nói chuyện khá lạ, đêm nay tôi sẽ soi thử người này.`, metadata: { category: "SUSPECT", action: "SUSPECT", targetId: randomPlayer.id } as QuickChatMetadata },
      { text: "Mọi người tranh thủ suy luận đi, Tiên Tri sẽ giúp kiểm chứng vào ban đêm.", metadata: { category: "ROLE", action: "ROLE_CLAIM", predictedRole: "SEER" } as QuickChatMetadata }
    ];
    return templates[Math.floor(Math.random() * templates.length)];
  }

  if (botRole === "BODYGUARD") {
    const templates = [
      { text: "Tôi là Bảo Vệ, tôi vẫn đang cố gắng cứu những mục tiêu quan trọng.", metadata: { category: "ROLE", action: "ROLE_CLAIM", predictedRole: "BODYGUARD" } as QuickChatMetadata },
      { text: `Tôi nghi ngờ ${randomPlayerName} là Sói, nhưng tôi sẽ tự lo che chắn cho bản thân và Dân làng.`, metadata: { category: "SUSPECT", action: "SUSPECT", targetId: randomPlayer.id } as QuickChatMetadata },
      { text: "Mọi người cứ tập trung lynch Sói, phần phòng thủ cứ để tôi lo.", metadata: { category: "ROLE", action: "ROLE_CLAIM", predictedRole: "BODYGUARD" } as QuickChatMetadata }
    ];
    return templates[Math.floor(Math.random() * templates.length)];
  }

  if (botRole === "WEREWOLF") {
    const innocent = alivePlayers.filter(p => secret.roles[p.id] !== "WEREWOLF");
    if (innocent.length > 0) {
      let suspiciousTarget = innocent[0];
      let maxSusp = -1;
      innocent.forEach(p => {
        const s = memory?.suspicion[p.id] ?? 0;
        if (s > maxSusp) {
          maxSusp = s;
          suspiciousTarget = p;
        }
      });
      return {
        text: `Tôi thấy lập luận của ${suspiciousTarget.username} nãy giờ không nhất quán lắm, có khi là Sói lảng tránh.`,
        metadata: { category: "SUSPECT", action: "SUSPECT", targetId: suspiciousTarget.id } as QuickChatMetadata
      };
    }
    return {
      text: `Tôi nghi ngờ ${randomPlayerName} là Sói, người này im lặng bất thường quá.`,
      metadata: { category: "SUSPECT", action: "SUSPECT", targetId: randomPlayer.id } as QuickChatMetadata
    };
  }

  const askForClaims = Math.random() < 0.4;
  if (askForClaims) {
    const templates = [
      "Có ai là Tiên Tri hay Bảo Vệ thực sự không? Hãy lộ vai đi để phe Dân biết đường mà vote!",
      "Hôm nay Tiên Tri có thông tin soi ai là Sói chưa? Cung cấp cho mọi người đi!",
      "Phe Dân đang thiếu thông tin quá, ai có chức năng lên tiếng đi."
    ];
    return { text: templates[Math.floor(Math.random() * templates.length)] };
  }

  const templates = [
    "Tôi chỉ là Dân thường thôi, mong Tiên Tri soi ra Sói sớm.",
    "Trận này căng quá, phe Dân làng phải hết sức cẩn thận kẻo treo cổ nhầm người.",
    "Tôi đang theo dõi kỹ các claim vai trò để tìm điểm mâu thuẫn."
  ];
  return { text: templates[Math.floor(Math.random() * templates.length)] };
}


/**
 * Computes the target for a bot during the Night action phase.
 */
export function getBotNightAction(
  botId: string,
  state: WerewolfState,
  botRole: PlayerRole
): { actionType: "MARK" | "EXECUTE" | "CHANGE_TARGET" | "INSPECT" | "PROTECT" | null; targetId: string | null } {
  const botPlayer = state.players.find(p => p.id === botId);
  if (!botPlayer || !botPlayer.alive) {
    return { actionType: null, targetId: null };
  }

  const aliveOthers = state.players.filter(p => p.alive && p.id !== botId);
  if (aliveOthers.length === 0) return { actionType: null, targetId: null };

  const memory = state.secret.botMemories?.[botId];

  if (botRole === "WEREWOLF") {
    const markedId = state.secret.markedTarget;
    const currentMarkedPlayer = markedId ? state.players.find(p => p.id === markedId) : null;

    if (!currentMarkedPlayer || !currentMarkedPlayer.alive) {
      // Sói chọn mục tiêu đánh dấu đêm đầu hoặc khi hết mark
      let targetId: string;
      if (state.round === 1) {
        // Đêm 1: Random đồng đều trong danh sách aliveOthers để phân tán mục tiêu khóa (33.3% mỗi người)
        const randomTarget = aliveOthers[Math.floor(Math.random() * aliveOthers.length)];
        targetId = randomTarget.id;
      } else {
        // Đêm 2+: Chọn mục tiêu dựa trên roleBelief và legacy trust
        const claimedSeer = aliveOthers.find(p => memory?.claims[p.id] === "SEER");
        if (claimedSeer) {
          targetId = claimedSeer.id;
        } else {
          let maxTrust = -1;
          targetId = aliveOthers[Math.floor(Math.random() * aliveOthers.length)].id;
          aliveOthers.forEach(p => {
            const belief = memory?.playerBeliefs?.[p.id];
            const t = belief ? belief.trust : (memory?.trust[p.id] ?? 0);
            if (t > maxTrust) {
              maxTrust = t;
              targetId = p.id;
            }
          });
        }
      }
      return { actionType: "MARK", targetId };
    } else {
      // Sói quyết định Hành quyết (Execute) hoặc Đổi mục tiêu (Change Target)
      const claimedSpecial = memory?.claims[currentMarkedPlayer.id] === "SEER" || memory?.claims[currentMarkedPlayer.id] === "BODYGUARD";
      const execChance = claimedSpecial ? 0.9 : 0.7;

      if (Math.random() < execChance) {
        return { actionType: "EXECUTE", targetId: currentMarkedPlayer.id };
      } else {
        const otherAlive = aliveOthers.filter(p => p.id !== markedId);
        if (otherAlive.length > 0) {
          let bestTargetId = otherAlive[0].id;
          let maxTrust = -1;
          otherAlive.forEach(p => {
            const belief = memory?.playerBeliefs?.[p.id];
            const t = belief ? belief.trust : (memory?.trust[p.id] ?? 0);
            if (t > maxTrust) {
              maxTrust = t;
              bestTargetId = p.id;
            }
          });
          // Thêm random factor 30% để đổi mục tiêu ngẫu nhiên
          if (Math.random() < 0.3) {
            const randomTarget = otherAlive[Math.floor(Math.random() * otherAlive.length)];
            bestTargetId = randomTarget.id;
          }
          return { actionType: "CHANGE_TARGET", targetId: bestTargetId };
        }
        return { actionType: "EXECUTE", targetId: currentMarkedPlayer.id };
      }
    }
  }

  if (botRole === "SEER") {
    // Tiên Tri soi người chưa soi, ưu tiên người có điểm nghi ngờ cao nhất
    const uninspected = aliveOthers.filter(p => !state.secret.seerInspections?.[p.id]);
    if (uninspected.length === 0) {
      return { actionType: "INSPECT", targetId: aliveOthers[0].id };
    }
    
    let targetId = uninspected[0].id;
    let maxSuspicion = -1;
    uninspected.forEach(p => {
      const belief = memory?.playerBeliefs?.[p.id];
      const s = belief ? belief.suspicion : (memory?.suspicion[p.id] ?? 0);
      if (s > maxSuspicion) {
        maxSuspicion = s;
        targetId = p.id;
      }
    });

    return { actionType: "INSPECT", targetId };
  }

  if (botRole === "BODYGUARD") {
    // Bảo Vệ cứu người chơi khác, không trùng người đêm trước
    const lastGuarded = state.secret.lastGuardTarget;
    const protectable = state.players.filter(p => p.alive && p.id !== lastGuarded);
    const pool = protectable.length > 0 ? protectable : state.players.filter(p => p.alive);
    
    let bestTargetId = pool[0].id;
    let maxScore = -9999;

    pool.forEach(p => {
      let score = 10;
      const belief = memory?.playerBeliefs?.[p.id];
      
      // 1. Chỉ số Tin tưởng/Nghi ngờ
      const t = belief ? belief.trust : (memory?.trust[p.id] ?? 30);
      const s = belief ? belief.suspicion : (memory?.suspicion[p.id] ?? 30);
      score += t * 0.5 - s * 0.3;

      // 2. Niềm tin vai trò
      if (belief) {
        const seerProb = belief.roleBelief.seer;
        const wolfProb = belief.roleBelief.werewolf;
        score += seerProb * 0.6; // Ưu tiên cứu Tiên Tri
        score -= wolfProb * 1.0; // Tránh bảo vệ Sói
      }

      // 3. Tự nhận vai trò
      if (memory?.claims[p.id] === "SEER") {
        score += 40;
      }

      // 4. Thông tin Khóa mục tiêu (markedTarget)
      const markedId = state.secret.markedTarget;
      if (markedId === p.id) {
        score += 25;
      }

      // 5. Trạng thái xác thực
      if (belief?.confirmedRole === "SEER" || belief?.confirmedRole === "VILLAGER" || belief?.confirmedRole === "BODYGUARD") {
        score += 30;
      } else if (belief?.confirmedRole === "WEREWOLF") {
        score -= 100;
      }

      // 6. Yếu tố ngẫu nhiên
      score += Math.random() * 15;

      if (score > maxScore) {
        maxScore = score;
        bestTargetId = p.id;
      }
    });

    return { actionType: "PROTECT", targetId: bestTargetId };
  }

  return { actionType: null, targetId: null };
}

/**
 * Computes the vote of a bot during the Day voting phase based on suspicion.
 */
export function getBotVoteAction(
  botId: string,
  state: WerewolfState,
  botRole: PlayerRole
): string {
  const botPlayer = state.players.find(p => p.id === botId);
  if (!botPlayer || !botPlayer.alive) return "ABSTAIN";

  const aliveOthers = state.players.filter(p => p.alive && p.id !== botId);
  if (aliveOthers.length === 0) return "ABSTAIN";

  const memory = state.secret.botMemories?.[botId];

  // 1. Nếu là Sói: vote cho dân làng có điểm nghi ngờ/tin cậy cao nhất, tránh vote đồng bọn (trừ phi hiến tế đồng đội bị nghi ngờ quá cao >= 80)
  if (botRole === "WEREWOLF") {
    const wolfTeammates = aliveOthers.filter(p => state.secret.roles[p.id] === "WEREWOLF");
    const highlySuspectedTeammate = wolfTeammates.find(p => (memory?.suspicion[p.id] ?? 0) >= 80);

    if (highlySuspectedTeammate && Math.random() < 0.7) {
      return highlySuspectedTeammate.id;
    }

    const innocentPlayers = aliveOthers.filter(p => state.secret.roles[p.id] !== "WEREWOLF");
    if (innocentPlayers.length > 0) {
      let targetId = innocentPlayers[0].id;
      let maxSuspicion = -1;
      innocentPlayers.forEach(p => {
        const s = memory?.suspicion[p.id] ?? 0;
        if (s > maxSuspicion) {
          maxSuspicion = s;
          targetId = p.id;
        }
      });
      return targetId;
    }
    return aliveOthers[0].id;
  }

  // 2. Nếu là Tiên Tri: vote 100% cho Sói đã soi ra
  if (botRole === "SEER") {
    const wolfId = Object.keys(state.secret.roles).find(k => state.secret.roles[k] === "WEREWOLF");
    if (wolfId && state.secret.seerInspections?.[wolfId] && state.players.find(p => p.id === wolfId)?.alive) {
      return wolfId!;
    }
  }

  // 3. Dân thường/Bảo vệ: Vote người có điểm nghi ngờ cao nhất
  let targetId = "ABSTAIN";
  let maxSuspicion = Math.max(15, 45 - state.round * 3);

  aliveOthers.forEach(p => {
    const s = (memory?.suspicion[p.id] ?? 0) + state.round * 2;
    if (s > maxSuspicion) {
      maxSuspicion = s;
      targetId = p.id;
    }
  });

  return targetId;
}

/**
 * Loại bỏ dấu tiếng Việt để so khớp dễ dàng hơn.
 */
function normalizeVietnamese(str: string): string {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
}

/**
 * Cập nhật bộ nhớ suy luận sau khi có kết quả ban đêm.
 */
export function updateBotMemoryAfterNight(state: WerewolfState): WerewolfState {
  const nextState = JSON.parse(JSON.stringify(state)) as WerewolfState;
  const secret = nextState.secret;
  if (!secret.botMemories) return nextState;

  const lastLog = nextState.logs[nextState.logs.length - 1] || "";
  const someoneDied = lastLog.includes("bị Ma Sói giết") || lastLog.includes("bị sát hại") || lastLog.includes("died") || lastLog.includes("killed");
  const saveOccurred = lastLog.includes("cứu mạng") || lastLog.includes("saved") || lastLog.includes("protected");

  nextState.players.forEach(bot => {
    if (!bot.isBot || !bot.alive) return;
    const memory = secret.botMemories?.[bot.id];
    if (!memory) return;

    initializeBotBeliefs(memory, nextState.players);

    // 1. Cập nhật các giá trị legacy nghi ngờ/tin tưởng
    nextState.players.forEach(p => {
      if (p.id === bot.id) return;
      if (!memory.suspicion[p.id]) memory.suspicion[p.id] = 30;
      if (!memory.trust[p.id]) memory.trust[p.id] = 30;

      if (someoneDied && p.alive) {
        memory.suspicion[p.id] = Math.min(100, memory.suspicion[p.id] + 12);
      }

      if (saveOccurred) {
        if (memory.claims[p.id] === "BODYGUARD" && p.alive) {
          memory.trust[p.id] = Math.min(100, memory.trust[p.id] + 35);
          memory.suspicion[p.id] = Math.max(0, memory.suspicion[p.id] - 30);
        }
      }
      
      const belief = memory.playerBeliefs?.[p.id];
      if (belief) {
        belief.suspicion = memory.suspicion[p.id];
        belief.trust = memory.trust[p.id];
      }
    });

    // 2. Tạo và xử lý bằng chứng KILL_REVEALED nếu có người hi sinh
    nextState.players.forEach(p => {
      if (p.id === bot.id) return;
      const wasAlive = state.players.find(oldP => oldP.id === p.id)?.alive;
      if (wasAlive && !p.alive) {
        const evidence: Evidence = {
          id: `ev_sys_kill_${p.id}_${Date.now()}`,
          round: nextState.round,
          actorId: "SYSTEM",
          type: "KILL_REVEALED",
          targetId: p.id,
          weight: 10
        };
        const belief = memory.playerBeliefs?.[p.id];
        if (belief) {
          belief.evidence.push(evidence);
          if (belief.evidence.length > 20) belief.evidence.shift();
        }
        analyzeEvidence(
          bot.id,
          secret.roles[bot.id],
          "SYSTEM",
          evidence,
          memory,
          nextState.players,
          secret.roles,
          secret.seerInspections || {},
          secret.markedTarget
        );
      }
    });
  });

  return nextState;
}


/**
 * Cập nhật bộ nhớ suy luận sau mỗi lượt chat để bắt từ khóa.
 */
export function updateBotMemoryAfterChat(state: WerewolfState, message: ChatMessage): WerewolfState {
  const nextState = JSON.parse(JSON.stringify(state)) as WerewolfState;
  const secret = nextState.secret;
  if (!secret.botMemories) return nextState;

  const senderId = message.senderId;
  const text = normalizeVietnamese(message.text);

  nextState.players.forEach(bot => {
    if (!bot.isBot || !bot.alive || bot.id === senderId) return;

    const memory = secret.botMemories?.[bot.id];
    if (!memory) return;

    const botRole = secret.roles[bot.id];

    if (!memory.suspicion[senderId]) memory.suspicion[senderId] = 30;
    if (!memory.trust[senderId]) memory.trust[senderId] = 30;
    if (!memory.roleContradictions) memory.roleContradictions = {};

    // A. Phát hiện người tự nhận Tiên Tri
    const isSeerClaim = text.includes("toi la tien tri") || text.includes("minh la tien tri") || text.includes("nhan tien tri") ||
                        text.includes("toi la seer") || text.includes("minh la seer") || text.includes("nhan seer") ||
                        text.includes("role tien tri") || text.includes("chuc nang tien tri") || text.includes("chuc nang seer");

    if (isSeerClaim) {
      memory.claims[senderId] = "SEER";
      if (botRole === "SEER") {
        // Tội phản bác: người này giả mạo Tiên Tri thật (chính là Bot)
        memory.suspicion[senderId] = 100;
        memory.trust[senderId] = 0;
        memory.roleContradictions[senderId] = true;
      } else {
        const otherClaimer = Object.keys(memory.claims).find(id => id !== senderId && memory.claims[id] === "SEER");
        if (otherClaimer) {
          // Tranh chấp vai trò: 2 người nhận Tiên Tri -> Nghi ngờ cả 2
          memory.suspicion[senderId] = 90;
          memory.suspicion[otherClaimer] = 90;
          memory.roleContradictions[senderId] = true;
          memory.roleContradictions[otherClaimer] = true;
        } else {
          // Chưa ai nhận -> Tạm thời tin tưởng
          memory.trust[senderId] = Math.min(100, memory.trust[senderId] + 25);
          memory.suspicion[senderId] = Math.max(0, memory.suspicion[senderId] - 20);
        }
      }
    }

    // B. Phát hiện người tự nhận Bảo Vệ
    const isGuardClaim = text.includes("toi la bao ve") || text.includes("minh la bao ve") || text.includes("nhan bao ve") ||
                         text.includes("toi la bodyguard") || text.includes("minh la bodyguard") || text.includes("nhan bodyguard") ||
                         text.includes("role bao ve") || text.includes("chuc nang bao ve") || text.includes("chuc nang bodyguard");

    if (isGuardClaim) {
      memory.claims[senderId] = "BODYGUARD";
      if (botRole === "BODYGUARD") {
        // Tội phản bác: người này giả mạo Bảo Vệ thật (chính là Bot)
        memory.suspicion[senderId] = 100;
        memory.trust[senderId] = 0;
        memory.roleContradictions[senderId] = true;
      } else {
        const otherClaimer = Object.keys(memory.claims).find(id => id !== senderId && memory.claims[id] === "BODYGUARD");
        if (otherClaimer) {
          // Tranh chấp vai trò -> Nghi ngờ cả 2
          memory.suspicion[senderId] = 90;
          memory.suspicion[otherClaimer] = 90;
          memory.roleContradictions[senderId] = true;
          memory.roleContradictions[otherClaimer] = true;
        } else {
          memory.trust[senderId] = Math.min(100, memory.trust[senderId] + 25);
          memory.suspicion[senderId] = Math.max(0, memory.suspicion[senderId] - 20);
        }
      }
    }

    // C. Quét hành động tố cáo / bảo lãnh của người chơi
    nextState.players.forEach(target => {
      if (target.id === senderId) return;
      const targetName = normalizeVietnamese(target.username);

      if (text.includes(targetName)) {
        const isAccusing = text.includes("la soi") || text.includes("nghi") || text.includes("vote");
        const isVouching = text.includes("tot") || text.includes("tin") || text.includes("trong sach");

        if (isAccusing) {
          if (memory.trust[senderId] > 50) {
            memory.suspicion[target.id] = Math.min(100, (memory.suspicion[target.id] || 30) + 15);
          }
          if (memory.suspicion[senderId] > 60) {
            memory.suspicion[target.id] = Math.max(0, (memory.suspicion[target.id] || 30) - 10);
          }
        }

        if (isVouching) {
          if (memory.trust[senderId] > 50) {
            memory.trust[target.id] = Math.min(100, (memory.trust[target.id] || 30) + 15);
            memory.suspicion[target.id] = Math.max(0, (memory.suspicion[target.id] || 30) - 10);
          }
          if (memory.suspicion[senderId] > 60) {
            memory.suspicion[target.id] = Math.min(100, (memory.suspicion[target.id] || 30) + 15);
          }
        }
      }
    });
  });

  return nextState;
}

/**
 * Cập nhật bộ nhớ suy luận sau biểu quyết treo cổ.
 */
export function updateBotMemoryAfterVote(state: WerewolfState): WerewolfState {
  const nextState = JSON.parse(JSON.stringify(state)) as WerewolfState;
  const secret = nextState.secret;
  if (!secret.botMemories) return nextState;

  // Find who died (lynched) this day round by comparing alive state deltas
  let lynchedPlayerId: string | undefined = undefined;
  nextState.players.forEach(p => {
    const wasAlive = state.players.find(oldP => oldP.id === p.id)?.alive;
    if (wasAlive && !p.alive) {
      lynchedPlayerId = p.id;
    }
  });

  if (!lynchedPlayerId) return nextState;
  const isLynchWolf = secret.roles[lynchedPlayerId] === "WEREWOLF";

  nextState.players.forEach(bot => {
    if (!bot.isBot || !bot.alive) return;
    const memory = secret.botMemories?.[bot.id];
    if (!memory) return;

    initializeBotBeliefs(memory, nextState.players);

    // 1. Cập nhật các giá trị legacy nghi ngờ/tin tưởng
    nextState.players.forEach(voter => {
      if (voter.id === bot.id) return;
      if (!memory.suspicion[voter.id]) memory.suspicion[voter.id] = 30;
      if (!memory.trust[voter.id]) memory.trust[voter.id] = 30;

      const castedVoteTargetId = nextState.votes[voter.id];

      if (castedVoteTargetId === lynchedPlayerId) {
        if (isLynchWolf) {
          // Vote đúng Sói -> Tăng tin cậy
          memory.trust[voter.id] = Math.min(100, memory.trust[voter.id] + 20);
          memory.suspicion[voter.id] = Math.max(0, memory.suspicion[voter.id] - 20);
        } else {
          // Vote nhầm dân -> Tăng nghi ngờ nhẹ
          memory.suspicion[voter.id] = Math.min(100, memory.suspicion[voter.id] + 8);
          memory.trust[voter.id] = Math.max(0, memory.trust[voter.id] - 8);
        }
      }
      
      const belief = memory.playerBeliefs?.[voter.id];
      if (belief) {
        belief.suspicion = memory.suspicion[voter.id];
        belief.trust = memory.trust[voter.id];
      }
    });

    // 2. Tạo và xử lý bằng chứng VOTE_REVEALED
    const evidence: Evidence = {
      id: `ev_sys_lynch_${lynchedPlayerId}_${Date.now()}`,
      round: nextState.round,
      actorId: "SYSTEM",
      type: "VOTE_REVEALED",
      targetId: lynchedPlayerId,
      weight: 10
    };
    const belief = memory.playerBeliefs?.[lynchedPlayerId!];
    if (belief) {
      belief.evidence.push(evidence);
      if (belief.evidence.length > 20) belief.evidence.shift();
    }
    analyzeEvidence(
      bot.id,
      secret.roles[bot.id],
      "SYSTEM",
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
 * Theo dõi im lặng và tăng nghi ngờ của các Bot đối với những người chơi không chat.
 */
export function updateBotMemoryForSilence(state: WerewolfState): WerewolfState {
  const nextState = JSON.parse(JSON.stringify(state)) as WerewolfState;
  const secret = nextState.secret;
  if (!secret.botMemories) return nextState;

  // Thời gian thảo luận kéo dài khoảng 45s (PHASE_DURATIONS.DAY_DISCUSSION = 45000), lấy mốc 48s đổ lại
  const discussionStartTime = Date.now() - 48000;

  nextState.players.forEach(bot => {
    if (!bot.isBot || !bot.alive) return;
    const memory = secret.botMemories?.[bot.id];
    if (!memory) return;

    initializeBotBeliefs(memory, nextState.players);

    if (!memory.silenceCount) memory.silenceCount = {};
    const silCounts = memory.silenceCount;

    nextState.players.forEach(p => {
      if (p.id === bot.id || !p.alive) return;

      // Kiểm tra xem người này có gửi tin nhắn nào trong round thảo luận vừa rồi không
      const sentMessage = nextState.chat.some(msg => msg.senderId === p.id && msg.timestamp >= discussionStartTime);

      if (!sentMessage) {
        const currentSilence = silCounts[p.id] ?? 0;
        const newSilence = currentSilence + 1;
        silCounts[p.id] = newSilence;

        // Tăng nghi ngờ nhẹ (+4 mỗi vòng im lặng)
        if (!memory.suspicion[p.id]) memory.suspicion[p.id] = 30;
        memory.suspicion[p.id] = Math.min(100, memory.suspicion[p.id] + 4);
      } else {
        silCounts[p.id] = 0;
      }

      const belief = memory.playerBeliefs?.[p.id];
      if (belief) {
        belief.suspicion = memory.suspicion[p.id];
        belief.trust = memory.trust[p.id];
      }
    });
  });

  return nextState;
}
