import { WerewolfPlayer, PlayerRole, WerewolfState, ChatMessage } from "./types";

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
): string {
  const botPlayer = state.players.find(p => p.id === botId);
  if (!botPlayer || !botPlayer.alive) return "";

  const alivePlayers = state.players.filter(p => p.alive && p.id !== botId);
  if (alivePlayers.length === 0) return "";

  const randomPlayer = alivePlayers[Math.floor(Math.random() * alivePlayers.length)];
  const randomPlayerName = randomPlayer ? randomPlayer.username : "ai đó";

  // Chỉ chat trong phase DAY_DISCUSSION
  if (state.phase !== "DAY_DISCUSSION") {
    return "";
  }

  const secret = state.secret;

  // 1. Logic cho TIÊN TRI (SEER)
  if (botRole === "SEER") {
    // Tìm các người chơi đã được soi và còn sống
    const inspectedIds = Object.keys(secret.seerInspections || {}).filter(
      id => id !== botId && state.players.find(p => p.id === id)?.alive
    );

    if (inspectedIds.length > 0) {
      // Chọn ngẫu nhiên một người đã soi
      const targetId = inspectedIds[Math.floor(Math.random() * inspectedIds.length)];
      const targetPlayer = state.players.find(p => p.id === targetId);
      const isWolf = secret.roles[targetId] === "WEREWOLF";

      if (targetPlayer) {
        if (isWolf) {
          // Phát hiện Sói -> 75% công bố vai trò để lynch Sói, 25% bóng gió
          if (Math.random() < 0.75) {
            return `Tôi chính là Tiên Tri! Đêm qua tôi soi ${targetPlayer.username}, người này chính là Ma Sói 🐺! Mọi người vote treo cổ ${targetPlayer.username} gấp!`;
          } else {
            return `Tôi có trực giác cực kỳ mạnh mẽ rằng ${targetPlayer.username} là Sói, biểu cảm của người này mờ ám lắm. Tin tôi đi!`;
          }
        } else {
          // Soi ra Dân làng tốt -> Xác nhận bảo vệ họ
          if (Math.random() < 0.5) {
            return `Đêm qua tôi soi ${targetPlayer.username} rồi, người này là Dân làng tốt phe mình nha, tin tưởng được!`;
          } else {
            return `Tôi thấy ${targetPlayer.username} lập luận rất trong sạch, tôi tin người này phe Dân làng.`;
          }
        }
      }
    }
    // Nếu chưa soi được ai hoặc 30% nói câu chung
    const templates = [
      "Tôi là Tiên Tri nè, có ai muốn tôi soi thử đêm nay không?",
      "Vòng thảo luận căng quá, tôi đang phân vân chưa biết soi ai tiếp theo.",
      `Tôi cảm thấy hơi nghi ngờ ${randomPlayerName}, có nên soi người này không nhỉ?`
    ];
    return templates[Math.floor(Math.random() * templates.length)];
  }

  // 2. Logic cho BẢO VỆ (BODYGUARD)
  if (botRole === "BODYGUARD") {
    const lastGuardedId = secret.lastGuardTarget;
    const guardedPlayer = lastGuardedId ? state.players.find(p => p.id === lastGuardedId) : null;

    if (guardedPlayer && guardedPlayer.alive && Math.random() < 0.6) {
      const templates = [
        `Tối qua tôi là Bảo vệ, tôi đã chọn cứu ${guardedPlayer.username} nha!`,
        `Yên tâm thảo luận đi, tối qua tôi bảo vệ ${guardedPlayer.username} nên người này tuyệt đối an toàn.`,
        `Tôi vừa bảo vệ ${guardedPlayer.username} đêm trước đấy, đêm nay phải đổi mục tiêu cứu.`
      ];
      return templates[Math.floor(Math.random() * templates.length)];
    }
    const templates = [
      "Tôi là Bảo Vệ, tôi vẫn đang âm thầm cứu người bị đánh dấu.",
      "Mọi người cứ suy luận đi, tôi sẽ lo phần che chắn ban đêm.",
      `Bảo vệ khuyên mọi người nên tập trung nghi vấn vào ${randomPlayerName} xem.`
    ];
    return templates[Math.floor(Math.random() * templates.length)];
  }

  // 3. Logic cho MA SÓI (WEREWOLF) - Giả danh nói dối
  if (botRole === "WEREWOLF") {
    const rand = Math.random();
    
    if (rand < 0.4) {
      // Giả Tiên Tri để tung hỏa mù hoặc đổ tội
      const fakeTarget = alivePlayers[Math.floor(Math.random() * alivePlayers.length)];
      if (Math.random() < 0.5) {
        // Đổ tội cho người khác là Sói (Lynch họ)
        return `Tôi chính là Tiên Tri! Đêm qua tôi soi ${fakeTarget.username} ra Ma Sói 🐺 rồi! Mọi người cùng vote treo cổ ${fakeTarget.username} thôi!`;
      } else {
        // Bảo vệ đồng đội hoặc người chơi khác để lấy lòng tin
        return `Đêm qua tôi làm Tiên Tri và soi ${fakeTarget.username} rồi, người này hoàn toàn trong sạch nha.`;
      }
    } 
    else if (rand < 0.7) {
      // Giả Bảo Vệ
      const fakeTarget = alivePlayers[Math.floor(Math.random() * alivePlayers.length)];
      return `Tôi là Bảo Vệ đây, đêm qua tôi đã cứu ${fakeTarget.username} thành công nên không có ai chết đấy!`;
    } 
    else {
      // Đổ tội hoặc tự vệ khi bị nghi ngờ
      if (state.votes[botId] || Math.random() < 0.4) {
        const templates = [
          "Tôi là Dân làng tốt oan uổng quá, đừng vote tôi bừa bãi!",
          "Sao mọi người lại nghi ngờ tôi? Tôi thề tôi là phe dân làng!",
          "Đừng vote tôi phí phiếu, hãy tập trung vào người đáng nghi hơn."
        ];
        return templates[Math.floor(Math.random() * templates.length)];
      }
      return `Tôi thấy ${randomPlayerName} nói chuyện cứ lảng tránh thế nào ấy, tôi nghi ngờ người này là Sói nhất.`;
    }
  }

  // 4. Logic cho DÂN LÀNG (VILLAGER) - Thảo luận, đòi thông tin
  const askForClaims = Math.random() < 0.4;
  if (askForClaims) {
    const templates = [
      "Có ai là Tiên Tri hay Bảo Vệ đã soi/cứu được gì chưa? Lên tiếng đi để phe Dân có hướng đi!",
      "Bảo vệ tối qua cứu ai vậy? Có cứu trúng người bị mark không?",
      "Ai có chức năng lộ vai đi để dễ thảo luận, thời gian không còn nhiều đâu."
    ];
    return templates[Math.floor(Math.random() * templates.length)];
  }

  const accuse = Math.random() < 0.5;
  if (accuse) {
    return `Theo tôi thấy thì ${randomPlayerName} có biểu hiện đáng nghi nhất, nãy giờ nói chuyện mâu thuẫn quá.`;
  }

  const templates = [
    "Tôi chỉ là Dân thường thôi, không có thông tin gì cả.",
    "Tôi đang cân nhắc kỹ phiếu vote, phe dân phải đoàn kết lại.",
    "Nếu ai đó tự xưng là Tiên Tri, hãy cho biết đêm qua soi ai đi!"
  ];
  return templates[Math.floor(Math.random() * templates.length)];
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
      let targetId = aliveOthers[0].id;
      const claimedSeer = aliveOthers.find(p => memory?.claims[p.id] === "SEER");
      
      if (claimedSeer) {
        // Ưu tiên cắn người nhận vai Tiên Tri
        targetId = claimedSeer.id;
      } else {
        // Ưu tiên cắn người tin cậy cao nhất của phe dân
        let maxTrust = -1;
        aliveOthers.forEach(p => {
          const t = memory?.trust[p.id] ?? 0;
          if (t > maxTrust) {
            maxTrust = t;
            targetId = p.id;
          }
        });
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
          const target = otherAlive[Math.floor(Math.random() * otherAlive.length)];
          return { actionType: "CHANGE_TARGET", targetId: target.id };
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
      const s = memory?.suspicion[p.id] ?? 0;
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
    
    // Ưu tiên cứu người đang bị đánh dấu Mark công khai (80% cơ hội để tránh vòng lặp vô tận cứu mạng)
    const markedId = state.secret.markedTarget;
    const markedPlayer = markedId ? pool.find(p => p.id === markedId) : null;
    if (markedPlayer && Math.random() < 0.8) {
      return { actionType: "PROTECT", targetId: markedPlayer.id };
    }

    // Bảo vệ người tin cậy cao nhất
    let targetId = pool[0].id;
    let maxTrust = -1;
    pool.forEach(p => {
      const t = memory?.trust[p.id] ?? 0;
      if (t > maxTrust) {
        maxTrust = t;
        targetId = p.id;
      }
    });

    return { actionType: "PROTECT", targetId };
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

  // 1. Nếu là Sói: vote cho dân làng có điểm nghi ngờ/tin cậy cao nhất, tránh vote đồng bọn
  if (botRole === "WEREWOLF") {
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
  // Càng về các vòng sau, mức độ nghi ngờ tối thiểu để vote càng giảm (bots trở nên paranoid hơn để tránh treo phiếu vô tận)
  let maxSuspicion = Math.max(15, 45 - state.round * 3);

  aliveOthers.forEach(p => {
    // Tăng nhẹ điểm nghi ngờ thực tế theo số vòng đấu để kích thích lynch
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

  nextState.players.forEach(bot => {
    if (!bot.isBot || !bot.alive) return;
    const memory = secret.botMemories?.[bot.id];
    if (!memory) return;

    const lastLog = nextState.logs[nextState.logs.length - 1] || "";
    const someoneDied = lastLog.includes("bị sát hại") || lastLog.includes("died") || lastLog.includes("killed");
    const saveOccurred = lastLog.includes("cứu mạng") || lastLog.includes("saved") || lastLog.includes("protected");

    nextState.players.forEach(p => {
      if (p.id === bot.id) return;
      if (!memory.suspicion[p.id]) memory.suspicion[p.id] = 30;
      if (!memory.trust[p.id]) memory.trust[p.id] = 30;

      // Nếu có người chết, tăng nhẹ nghi ngờ những người còn sống sót
      if (someoneDied && p.alive) {
        memory.suspicion[p.id] = Math.min(100, memory.suspicion[p.id] + 12);
      }

      // Nếu Bảo vệ cứu thành công, tăng mạnh tin tưởng cho người tự xưng Bảo vệ
      if (saveOccurred) {
        if (memory.claims[p.id] === "BODYGUARD" && p.alive) {
          memory.trust[p.id] = Math.min(100, memory.trust[p.id] + 35);
          memory.suspicion[p.id] = Math.max(0, memory.suspicion[p.id] - 30);
        }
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

    // A. Phát hiện người tự nhận Tiên Tri
    if (text.includes("toi la tien tri") || text.includes("minh la tien tri") || text.includes("nhan tien tri")) {
      memory.claims[senderId] = "SEER";
      if (botRole === "SEER") {
        // Tội phản bác: người này giả mạo
        memory.suspicion[senderId] = 100;
        memory.trust[senderId] = 0;
      } else {
        const otherClaimer = Object.keys(memory.claims).find(id => id !== senderId && memory.claims[id] === "SEER");
        if (otherClaimer) {
          // Tranh chấp vai trò
          memory.suspicion[senderId] = Math.min(100, memory.suspicion[senderId] + 45);
          memory.suspicion[otherClaimer] = Math.min(100, memory.suspicion[otherClaimer] + 45);
        } else {
          memory.trust[senderId] = Math.min(100, memory.trust[senderId] + 25);
          memory.suspicion[senderId] = Math.max(0, memory.suspicion[senderId] - 20);
        }
      }
    }

    // B. Phát hiện người tự nhận Bảo Vệ
    if (text.includes("toi la bao ve") || text.includes("minh la bao ve") || text.includes("nhan bao ve")) {
      memory.claims[senderId] = "BODYGUARD";
      if (botRole === "BODYGUARD") {
        memory.suspicion[senderId] = 100;
        memory.trust[senderId] = 0;
      } else {
        const otherClaimer = Object.keys(memory.claims).find(id => id !== senderId && memory.claims[id] === "BODYGUARD");
        if (otherClaimer) {
          memory.suspicion[senderId] = Math.min(100, memory.suspicion[senderId] + 45);
          memory.suspicion[otherClaimer] = Math.min(100, memory.suspicion[otherClaimer] + 45);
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

  const lastLog = nextState.logs[nextState.logs.length - 1] || "";
  const lynchedName = lastLog.includes("đã bị treo cổ") ? lastLog.split(" ")[2] : null; 
  if (!lynchedName) return nextState;

  const lynchedPlayer = nextState.players.find(p => p.username === lynchedName);
  if (!lynchedPlayer) return nextState;

  const isLynchWolf = secret.roles[lynchedPlayer.id] === "WEREWOLF";

  nextState.players.forEach(bot => {
    if (!bot.isBot || !bot.alive) return;
    const memory = secret.botMemories?.[bot.id];
    if (!memory) return;

    nextState.players.forEach(voter => {
      if (voter.id === bot.id) return;
      if (!memory.suspicion[voter.id]) memory.suspicion[voter.id] = 30;
      if (!memory.trust[voter.id]) memory.trust[voter.id] = 30;

      const castedVoteTargetId = nextState.votes[voter.id];

      if (castedVoteTargetId === lynchedPlayer.id) {
        if (isLynchWolf) {
          // Vote đúng Sói -> Tăng tin cậy
          memory.trust[voter.id] = Math.min(100, memory.trust[voter.id] + 35);
          memory.suspicion[voter.id] = Math.max(0, memory.suspicion[voter.id] - 30);
        } else {
          // Vote nhầm dân -> Tăng nghi ngờ
          memory.suspicion[voter.id] = Math.min(100, memory.suspicion[voter.id] + 20);
          memory.trust[voter.id] = Math.max(0, memory.trust[voter.id] - 15);
        }
      }
    });
  });

  return nextState;
}
