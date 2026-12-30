import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
const NextResponseServer = NextResponse;
import { 
  initializeGame, 
  moveToNextPhase, 
  tickBots, 
  addChatMessage, 
  checkWinCondition 
} from "@/lib/werewolf/engine";
import { validateNightAction, validateVoteAction } from "@/lib/werewolf/validator";
import { serializeStateForPlayer } from "@/lib/werewolf/serializer";
import { calculateRewards } from "@/lib/werewolf/reward";
import { splitWerewolfPot } from "@/lib/economy";
import { lockRoom } from "@/lib/dbLock";
import { PHASE_DURATIONS } from "@/lib/werewolf/constants";

// Bot generator templates
const BOT_NAMES = ["Gà Sát Thủ 🤖", "Gà Thám Tử 🤖", "Gà Bảo Vệ 🤖", "Gà Nhút Nhát 🤖", "Gà Tinh Nghịch 🤖", "Gà Thông Thái 🤖"];
const BOT_AVATARS = ["avatar_chicken.png"];

function generateRandomBot(excludeIds: string[]) {
  const name = BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)];
  const botId = `bot_${Math.random().toString(36).substring(2, 9)}`;
  return {
    id: botId,
    username: name,
    avatar: BOT_AVATARS[0],
    isBot: true,
    alive: true,
    ready: true,
    marked: false,
  };
}

/**
 * Handles lazy phase transitions and bot ticks on request.
 */
async function processLazyTicks(room: any, boardObj: any) {
  let state = boardObj;
  let changed = false;

  while (state.status === "PLAYING" && Date.now() >= state.phaseEndsAt) {
    changed = true;

    // 1. Force bots to make decisions before phase ending
    if (state.phase === "NIGHT_WOLF") {
      state = tickBots(state);
      const secret = state.secret;
      const roles = secret.roles;
      const wolfId = Object.keys(roles).find(k => roles[k] === "WEREWOLF");
      const wolfPlayer = state.players.find((p: any) => p.id === wolfId);
      if (wolfId && wolfPlayer?.alive && !(secret as any).wolfAction) {
        const aliveOthers = state.players.filter((p: any) => p.alive && p.id !== wolfId);
        if (aliveOthers.length > 0) {
          const defaultTarget = aliveOthers[0].id;
          if (!secret.markedTarget) {
            (secret as any).wolfAction = "MARK";
            (secret as any).wolfTarget = defaultTarget;
          } else {
            (secret as any).wolfAction = "EXECUTE";
            (secret as any).wolfTarget = secret.markedTarget;
          }
        }
      }
    }
    else if (state.phase === "NIGHT_SEER") {
      state = tickBots(state);
      const secret = state.secret;
      const roles = secret.roles;
      const seerId = Object.keys(roles).find(k => roles[k] === "SEER");
      const seerPlayer = state.players.find((p: any) => p.id === seerId);
      if (seerId && seerPlayer?.alive && !(secret as any).seerTarget) {
        const aliveOthers = state.players.filter((p: any) => p.alive && p.id !== seerId);
        const uninspected = aliveOthers.filter((p: any) => !secret.seerInspections?.[p.id]);
        if (uninspected.length > 0) {
          (secret as any).seerTarget = uninspected[0].id;
        } else if (aliveOthers.length > 0) {
          (secret as any).seerTarget = aliveOthers[0].id;
        }
      }
    }
    else if (state.phase === "NIGHT_GUARD") {
      state = tickBots(state);
      const secret = state.secret;
      const roles = secret.roles;
      const guardId = Object.keys(roles).find(k => roles[k] === "BODYGUARD");
      const guardPlayer = state.players.find((p: any) => p.id === guardId);
      if (guardId && guardPlayer?.alive && !secret.guardTarget) {
        const lastGuarded = secret.lastGuardTarget;
        const protectable = state.players.filter((p: any) => p.alive && p.id !== lastGuarded);
        const pool = protectable.length > 0 ? protectable : state.players.filter((p: any) => p.alive);
        if (pool.length > 0) {
          secret.guardTarget = pool[0].id;
        }
      }
    } 
    else if (state.phase === "DAY_VOTE") {
      state = tickBots(state);
      // Default any missing human votes to ABSTAIN
      state.players.forEach((p: any) => {
        if (!state.votes[p.id] && p.alive) {
          state.votes[p.id] = "ABSTAIN";
        }
      });
    }

    // 2. Perform the transition
    state = moveToNextPhase(state);

    // 3. If finished, handle reward updates in database
    if (state.status === "FINISHED" && state.winner) {
      const rewards = calculateRewards(state);
      const humanCount = state.players.filter((p: any) => !p.isBot).length;
      let multiplier = 1.0;
      if (humanCount === 3) multiplier = 0.9;
      else if (humanCount === 2) multiplier = 0.75;
      else if (humanCount === 1) multiplier = 0.5;

      const { calculateRankUpdate } = await import("@/lib/progression");
      const roles = state.secret?.roles || {};

      const didWin = (id: string) => (roles[id] === "WEREWOLF") === (state.winner === "WEREWOLF");
      const humanWinnerIds = state.players.filter((p: any) => !p.isBot && didWin(p.id)).map((p: any) => p.id);
      // Trận có bot luôn cược 0. Điều kiện này còn che các phòng tạo từ bản cũ.
      const pot = humanCount === state.players.length ? splitWerewolfPot(room.wager, humanCount, humanWinnerIds) : {};

      // Apply ELO and Egg updates to real players in database using Prisma Transaction
      await prisma.$transaction(async (tx) => {
        // Nhiều người cùng tải phòng lúc trận kết thúc: chỉ yêu cầu đầu tiên được trả thưởng
        await lockRoom(tx, room.id);
        const claimed = await tx.gameRoom.updateMany({
          where: { id: room.id, status: "PLAYING" },
          data: { status: "FINISHED" },
        });
        if (claimed.count === 0) return;

        for (const r of rewards) {
          if (r.playerId.startsWith("bot_")) {
            continue;
          }

          const pProfile = await tx.user.findUnique({
            where: { id: r.playerId }
          });

          if (pProfile) {
            const oldElo = pProfile.eloWerewolf ?? 100;
            const eloChange = Math.round(r.eloChange * multiplier);
            const newElo = oldElo + eloChange;

            const isWolf = roles[r.playerId] === "WEREWOLF";
            const won = (isWolf && state.winner === "WEREWOLF") || (!isWolf && state.winner === "VILLAGE");
            const outcome = won ? "WIN" : "LOSE";
            const rpChange = Math.round((won ? 25 : -15) * multiplier);

            const oldTier = pProfile.rankTierWerewolf ?? 1;
            const oldDiv = pProfile.rankDivisionWerewolf ?? 4;
            const oldPts = pProfile.rankPointsWerewolf ?? 0;

            const updatedRank = calculateRankUpdate(oldTier, oldDiv, oldPts, outcome, rpChange);

            console.log(`[Werewolf Rank] playerId=${r.playerId} username=${pProfile.username} eloBefore=${oldElo} eloAfter=${newElo} rpBefore=${oldPts} rpAfter=${updatedRank.rankPoints} tierBefore=${oldTier} tierAfter=${updatedRank.tier} divisionBefore=${oldDiv} divisionAfter=${updatedRank.division} multiplier=${multiplier}`);

            await tx.user.update({
              where: { id: r.playerId },
              data: {
                eloWerewolf: newElo,
                eggs: { increment: pot[r.playerId] ?? 0 },
                rankTierWerewolf: updatedRank.tier,
                rankDivisionWerewolf: updatedRank.division,
                rankPointsWerewolf: updatedRank.rankPoints,
                // Cập nhật global rank để tương thích ngược
                rankTier: updatedRank.tier,
                rankDivision: updatedRank.division,
                rankPoints: updatedRank.rankPoints
              }
            });
          }
        }
      });
    }
  }

  // 4. Discussion bot chat ticker: let bots talk periodically in DAY_DISCUSSION
  if (state.status === "PLAYING" && state.phase === "DAY_DISCUSSION") {
    // Check if enough time has passed since last chat message
    const lastMsg = state.chat[state.chat.length - 1];
    const timeSinceLastMsg = lastMsg ? Date.now() - lastMsg.timestamp : 99999;
    
    // Bots chat only if last message was at least 4.5 seconds ago
    if (timeSinceLastMsg >= 4500) {
      const initialChatLength = state.chat.length;
      state = tickBots(state);
      if (state.chat.length > initialChatLength) {
        changed = true;
      }
    }
  }

  if (changed) {
    // Update room in DB
    const updatedRoom = await prisma.gameRoom.update({
      where: { id: room.id },
      data: {
        // Không ghi lại "PLAYING", tránh mở lại phòng vừa được yêu cầu khác kết thúc
        ...(state.status === "FINISHED" ? { status: "FINISHED" } : {}),
        board: JSON.stringify(state),
        winnerId: state.winner === "WEREWOLF" ? 
          Object.keys(state.secret.roles).find(k => state.secret.roles[k] === "WEREWOLF") : null
      }
    });
    return { room: updatedRoom, state };
  }

  return { room, state };
}

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponseServer.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = user.id;
    const { action, roomId, data } = await req.json();

    if (!roomId) {
      return NextResponseServer.json({ error: "Thiếu ID phòng đấu" }, { status: 400 });
    }

    // Fetch game room
    const room = await prisma.gameRoom.findUnique({
      where: { id: roomId },
    });

    if (!room || room.gameType !== "WEREWOLF") {
      return NextResponseServer.json({ error: "Không tìm thấy phòng game Ma Sói" }, { status: 404 });
    }

    let boardObj: any = {};
    try {
      boardObj = JSON.parse(room.board);
    } catch (e) {
      return NextResponseServer.json({ error: "Dữ liệu phòng game bị lỗi" }, { status: 500 });
    }

    // Run lazy ticks first to ensure room state is up to date before handling any action
    const tickResult = await processLazyTicks(room, boardObj);
    const currentRoom = tickResult.room;
    let state = tickResult.state;

    // 0. Action: GET_ROOM
    if (action === "GET_ROOM") {
      const serialized = serializeStateForPlayer(state, userId);
      return NextResponseServer.json({ room: { ...currentRoom, board: JSON.stringify(serialized) } });
    }

    // 1. Action: READY
    if (action === "READY") {
      if (state.status !== "WAITING") {
        return NextResponseServer.json({ error: "Trận đấu đã bắt đầu" }, { status: 400 });
      }

      const player = state.players.find((p: any) => p.id === userId);
      if (!player) {
        return NextResponseServer.json({ error: "Bạn không có trong phòng này" }, { status: 400 });
      }

      player.ready = !player.ready;

      const updatedRoom = await prisma.gameRoom.update({
        where: { id: roomId },
        data: { board: JSON.stringify(state) }
      });

      const serialized = serializeStateForPlayer(state, userId);
      return NextResponseServer.json({ room: { ...updatedRoom, board: JSON.stringify(serialized) } });
    }

    // 2. Action: START
    if (action === "START") {
      if (currentRoom.playerXId !== userId) {
        return NextResponseServer.json({ error: "Chỉ chủ phòng mới có quyền bắt đầu" }, { status: 403 });
      }
      if (state.status !== "WAITING") {
        return NextResponseServer.json({ error: "Trận đấu đã bắt đầu" }, { status: 400 });
      }

      // Check settings to set mode
      state.settings.mode = data?.mode || state.settings.mode || "FRIEND";

      // Fill empty spots with bots up to exactly 4 players
      const excludeIds = state.players.map((p: any) => p.id);
      while (state.players.length < 4) {
        const bot = generateRandomBot(excludeIds);
        excludeIds.push(bot.id);
        state.players.push(bot);
        
        // Map bot ID to database slots if empty
        // In prisma model: playerOId, player3Id, player4Id
        // This is safe since bots won't conflict with real players who already joined
      }

      // Chỉ cập nhật các cột người chơi trong DB cho người thật để tránh vi phạm khóa ngoại (foreign key constraint) với các Bot
      const updateData: any = {};
      if (!currentRoom.playerOId && !state.players[1].isBot) updateData.playerOId = state.players[1].id;
      if (!currentRoom.player3Id && !state.players[2].isBot) updateData.player3Id = state.players[2].id;
      if (!currentRoom.player4Id && !state.players[3].isBot) updateData.player4Id = state.players[3].id;

      const hasBots = state.players.some((p: any) => p.isBot);
      const humanIds = state.players.filter((p: any) => !p.isBot).map((p: any) => p.id);
      if (hasBots) {
        state.settings.bet = 0;
        updateData.wager = 0;
      }

      // Initialize game state (roles, phases, logs, first timer)
      state = initializeGame(state.players, state.settings);

      updateData.status = "PLAYING";
      updateData.board = JSON.stringify(state);

      const updatedRoom = await prisma.$transaction(async (tx) => {
        await lockRoom(tx, roomId);
        const fresh = await tx.gameRoom.findUniqueOrThrow({ where: { id: roomId } });
        // Có người vừa vào hoặc đổi trạng thái: bắt đầu lại để không bỏ sót người đã góp cược
        if (fresh.status !== "WAITING" || fresh.board !== currentRoom.board) return null;

        // Thiếu người nên có bot vào thay: trận không tính cược, hoàn lại Trứng đã khóa
        if (hasBots && fresh.wager > 0) {
          await tx.user.updateMany({
            where: { id: { in: humanIds } },
            data: { eggs: { increment: fresh.wager } },
          });
        }
        return await tx.gameRoom.update({ where: { id: roomId }, data: updateData });
      });
      if (!updatedRoom) {
        return NextResponseServer.json({ error: "Phòng vừa thay đổi, vui lòng bấm bắt đầu lại" }, { status: 409 });
      }

      const serialized = serializeStateForPlayer(state, userId);
      return NextResponseServer.json({ room: { ...updatedRoom, board: JSON.stringify(serialized) } });
    }

    // If game has not started, block night/day actions
    if (state.status !== "PLAYING") {
      return NextResponseServer.json({ error: "Trận đấu chưa bắt đầu" }, { status: 400 });
    }

    const secret = state.secret;
    const myRole = secret.roles[userId];

    // 3. Action: NIGHT_ACTION (MARK, EXECUTE, CHANGE_TARGET, INSPECT, PROTECT)
    if (action === "NIGHT_ACTION") {
      const { type, targetId } = data; // type: "MARK" | "EXECUTE" | "CHANGE_TARGET" | "INSPECT" | "PROTECT"
      
      const validation = validateNightAction(userId, myRole, type, targetId, state);
      if (!validation.valid) {
        return NextResponseServer.json({ error: validation.error }, { status: 400 });
      }

      // Record choice
      if (myRole === "WEREWOLF") {
        secret.wolfAction = type;
        secret.wolfTarget = targetId;
      } else if (myRole === "SEER") {
        secret.seerTarget = targetId;
      } else if (myRole === "BODYGUARD") {
        secret.guardTarget = targetId;
      }

      // Check if all alive active roles have chosen. If so, we can instantly speed up the phase transition!
      // This is an amazing UX improvement! If all humans have acted, we can resolve immediately
      const activeAliveRoles = new Set<string>();
      state.players.forEach((p: any) => {
        if (p.alive && !p.isBot) {
          const r = secret.roles[p.id];
          if (r === "WEREWOLF" || r === "SEER" || r === "BODYGUARD") {
            activeAliveRoles.add(p.id);
          }
        }
      });

      // Check choices
      const allActed = Array.from(activeAliveRoles).every(pid => {
        const r = secret.roles[pid];
        if (r === "WEREWOLF") return !!secret.wolfAction;
        if (r === "SEER") return !!secret.seerTarget;
        if (r === "BODYGUARD") return !!secret.guardTarget;
        return true;
      });

      if (allActed) {
        // Force transition immediately by setting phaseEndsAt to now and ticking
        state.phaseEndsAt = Date.now() - 1000;
        const tickRes = await processLazyTicks(currentRoom, state);
        state = tickRes.state;
        const serialized = serializeStateForPlayer(state, userId);
        return NextResponseServer.json({ room: { ...tickRes.room, board: JSON.stringify(serialized) } });
      }

      // Otherwise, save choice and return
      const updatedRoom = await prisma.gameRoom.update({
        where: { id: roomId },
        data: { board: JSON.stringify(state) }
      });

      const serialized = serializeStateForPlayer(state, userId);
      return NextResponseServer.json({ room: { ...updatedRoom, board: JSON.stringify(serialized) } });
    }
    // 4. Action: CHAT (DAY_DISCUSSION)
    if (action === "CHAT") {
      const { text, metadata } = data;
      if (state.phase !== "DAY_DISCUSSION") {
        return NextResponseServer.json({ error: "Không trong thời gian thảo luận" }, { status: 400 });
      }

      const sender = state.players.find((p: any) => p.id === userId);
      if (!sender || !sender.alive) {
        return NextResponseServer.json({ error: "Bạn không thể gửi tin nhắn khi đã chết" }, { status: 403 });
      }

      // Server-side Cooldown Check (3 seconds)
      if (!state.secret.lastChatTimestamps) {
        state.secret.lastChatTimestamps = {};
      }
      const lastTime = state.secret.lastChatTimestamps[userId] || 0;
      const now = Date.now();
      if (now - lastTime < 3000) {
        return NextResponseServer.json({ error: "Thao tác quá nhanh, vui lòng đợi 3 giây" }, { status: 429 });
      }
      state.secret.lastChatTimestamps[userId] = now;

      // Server-side Metadata Validation
      if (metadata) {
        const validCategories = ["SUSPECT", "TRUST", "ANALYZE", "ROLE", "VOTE", "LOCK", "DEFEND"];
        if (!validCategories.includes(metadata.category)) {
          return NextResponseServer.json({ error: "Quick Chat category không hợp lệ" }, { status: 400 });
        }

        if (metadata.targetId) {
          const t1 = state.players.find((p: any) => p.id === metadata.targetId);
          if (!t1) {
            return NextResponseServer.json({ error: "Mục tiêu 1 không tồn tại" }, { status: 400 });
          }
        }

        if (metadata.targetId2) {
          const t2 = state.players.find((p: any) => p.id === metadata.targetId2);
          if (!t2) {
            return NextResponseServer.json({ error: "Mục tiêu 2 không tồn tại" }, { status: 400 });
          }
        }

        if (metadata.action === "ROLE_CLAIM" && metadata.predictedRole) {
          const validRoles = ["SEER", "BODYGUARD", "VILLAGER", "WEREWOLF"];
          if (!validRoles.includes(metadata.predictedRole)) {
            return NextResponseServer.json({ error: "Vai trò claim không hợp lệ" }, { status: 400 });
          }
          if (metadata.predictedRole === "WEREWOLF") {
            return NextResponseServer.json({ error: "Không được phép tự nhận là Ma Sói" }, { status: 400 });
          }
        }

        if (metadata.action === "SEER_REVEAL") {
          const senderRole = state.secret.roles[userId];
          if (senderRole !== "SEER") {
            return NextResponseServer.json({ error: "Chỉ Tiên Tri mới được tiết lộ kết quả soi" }, { status: 403 });
          }
        }
      }

      state = addChatMessage(state, userId, sender.username, text, metadata);

      const updatedRoom = await prisma.gameRoom.update({
        where: { id: roomId },
        data: { board: JSON.stringify(state) }
      });

      const serialized = serializeStateForPlayer(state, userId);
      return NextResponseServer.json({ room: { ...updatedRoom, board: JSON.stringify(serialized) } });
    }
    // 5. Action: VOTE
    if (action === "VOTE") {
      const { targetId } = data; // player ID or "ABSTAIN"

      const validation = validateVoteAction(userId, targetId, state);
      if (!validation.valid) {
        return NextResponseServer.json({ error: validation.error }, { status: 400 });
      }

      state.votes[userId] = targetId;

      // UX Improvement: If all alive players have voted, trigger immediate transition!
      const alivePlayers = state.players.filter((p: any) => p.alive && !p.isBot);
      const allVoted = alivePlayers.every((p: any) => !!state.votes[p.id]);

      if (allVoted) {
        state.phaseEndsAt = Date.now() - 1000;
        const tickRes = await processLazyTicks(currentRoom, state);
        state = tickRes.state;
        const serialized = serializeStateForPlayer(state, userId);
        return NextResponseServer.json({ room: { ...tickRes.room, board: JSON.stringify(serialized) } });
      }

      const updatedRoom = await prisma.gameRoom.update({
        where: { id: roomId },
        data: { board: JSON.stringify(state) }
      });

      const serialized = serializeStateForPlayer(state, userId);
      return NextResponseServer.json({ room: { ...updatedRoom, board: JSON.stringify(serialized) } });
    }

    return NextResponseServer.json({ error: "Hành động không hợp lệ" }, { status: 400 });
  } catch (error: any) {
    console.error("Lỗi trong Werewolf API:", error);
    return NextResponseServer.json({ error: error.message }, { status: 500 });
  }
}
