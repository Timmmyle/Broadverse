import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { lockRoom, type Tx } from "@/lib/dbLock";
import { splitWerewolfPot } from "@/lib/economy";
import { calculateRankUpdate } from "@/lib/progression";
import { DISCUSSION_OPTIONS_MS, ROOM_SIZES, roomSize } from "@/lib/werewolf/constants";
import {
  addDeadChatMessage,
  completePhaseActions,
  hasActedTonight,
  humanNightActors,
  initializeGame,
  moveToNextPhase,
  tickBots,
} from "@/lib/werewolf/engine";
import { botsCanTalk, claimOf, createBot, followPack, holdBots, humanSpeaks, isPackNight, packSpeaks } from "@/lib/werewolf/brain";
import { PLAYER_LINES, TARGET_LINES, type PlayerLineKey } from "@/lib/werewolf/lines";
import { understand } from "@/lib/werewolf/understand";
import { joinRematch, RoomError } from "@/lib/werewolf/lobby";
import { calculateRewards } from "@/lib/werewolf/reward";
import { serializeStateForPlayer } from "@/lib/werewolf/serializer";
import type { WerewolfState } from "@/lib/werewolf/types";
import { validateNightAction, validateVoteAction } from "@/lib/werewolf/validator";

type Room = NonNullable<Awaited<ReturnType<Tx["gameRoom"]["findUnique"]>>>;

const MAX_CHAT_LENGTH = 200;

const isPhaseOver = (state: WerewolfState) => state.status === "PLAYING" && Date.now() >= state.phaseEndsAt;

/** Cộng trừ Elo, hạng và chia tiền cược. Phòng đang được khóa và chưa FINISHED nên chỉ chạy một lần. */
async function payRewards(tx: Tx, room: Room, state: WerewolfState) {
  const humans = state.players.filter((p) => !p.isBot);
  const multiplier = { 1: 0.5, 2: 0.75, 3: 0.9 }[humans.length] ?? 1;
  const roles = state.secret.roles;
  const didWin = (id: string) => (roles[id] === "WEREWOLF") === (state.winner === "WEREWOLF");

  // Trận có bot luôn cược 0. Điều kiện này còn che các phòng tạo từ bản cũ.
  const stake = humans.length === state.players.length ? room.wager : 0;
  const pot = splitWerewolfPot(stake, humans.length, humans.filter((p) => didWin(p.id)).map((p) => p.id));

  state.results = {};
  for (const reward of calculateRewards(state)) {
    if (reward.playerId.startsWith("bot_")) continue;
    const profile = await tx.user.findUnique({ where: { id: reward.playerId } });
    if (!profile) continue;

    const eloChange = Math.round(reward.eloChange * multiplier);
    const won = didWin(reward.playerId);
    const rank = calculateRankUpdate(
      profile.rankTierWerewolf ?? 1,
      profile.rankDivisionWerewolf ?? 4,
      profile.rankPointsWerewolf ?? 0,
      won ? "WIN" : "LOSE",
      Math.round((won ? 25 : -15) * multiplier)
    );
    const eggs = pot[reward.playerId] ?? 0;
    state.results[reward.playerId] = { elo: eloChange, eggs: eggs - stake };

    await tx.user.update({
      where: { id: reward.playerId },
      data: {
        eloWerewolf: (profile.eloWerewolf ?? 100) + eloChange,
        eggs: { increment: eggs },
        rankTierWerewolf: rank.tier,
        rankDivisionWerewolf: rank.division,
        rankPointsWerewolf: rank.rankPoints,
        // Cập nhật global rank để tương thích ngược
        rankTier: rank.tier,
        rankDivision: rank.division,
        rankPoints: rank.rankPoints,
      },
    });
  }
}

/** Đưa trận tới đúng giai đoạn theo giờ hiện tại. */
async function advance(tx: Tx, room: Room, state: WerewolfState): Promise<WerewolfState> {
  while (isPhaseOver(state)) {
    state = moveToNextPhase(completePhaseActions(state));
    if (state.status === "FINISHED") await payRewards(tx, room, state);
  }
  return state;
}

/** Kết thúc giai đoạn sớm khi mọi người thật đã chọn xong. */
function endPhaseNow(state: WerewolfState) {
  state.phaseEndsAt = Date.now() - 1000;
}

function readText(value: unknown): string {
  const text = typeof value === "string" ? value.trim().slice(0, MAX_CHAT_LENGTH) : "";
  if (!text) throw new RoomError(400, "Tin nhắn trống");
  return text;
}

interface ChatInput {
  text?: unknown;
  key?: unknown;
  targetId?: unknown;
}

/** Câu bấm sẵn gửi key và người được nhắc tới, máy chủ tự viết câu. Câu gõ tay chỉ gửi text. */
function sendChat(state: WerewolfState, userId: string, data: ChatInput): WerewolfState {
  const sender = state.players.find((p) => p.id === userId);
  if (!sender) throw new RoomError(403, "Bạn không có trong phòng này");
  const toPack = sender.alive && isPackNight(state, userId);
  if (sender.alive && !toPack && state.phase !== "DAY_DISCUSSION") throw new RoomError(400, "Không trong thời gian thảo luận");

  const key = data.key === undefined || !sender.alive || toPack ? null : readLine(state, userId, data);
  const text = key ? "" : readText(data.text);
  const now = Date.now();
  const last = state.secret.lastChatTimestamps?.[userId] ?? 0;
  if (now - last < 1000) throw new RoomError(429, "Bạn nói nhanh quá, chờ một chút nhé");
  state.secret.lastChatTimestamps = { ...state.secret.lastChatTimestamps, [userId]: now };

  if (!sender.alive) return addDeadChatMessage(state, sender, text);
  if (toPack) packSpeaks(state, userId, text, now);
  else if (key) humanSpeaks(state, userId, key, { targetId: data.targetId as string | undefined });
  else {
    const meaning = understand(text, userId, state.players);
    humanSpeaks(state, userId, meaning.key, { ...meaning, text });
  }
  return state;
}

function readLine(state: WerewolfState, userId: string, data: ChatInput): PlayerLineKey {
  const key = data.key as PlayerLineKey;
  if (typeof key !== "string" || !Object.hasOwn(PLAYER_LINES, key)) throw new RoomError(400, "Câu nói không hợp lệ");
  if (TARGET_LINES.includes(key)) {
    const target = state.players.find((p) => p.id === data.targetId);
    if (!target?.alive || target.id === userId) throw new RoomError(400, "Người được nhắc tới không hợp lệ");
  } else delete data.targetId;
  if ((key === "seer" || key === "seerClear") && claimOf(state, userId) !== "SEER") {
    throw new RoomError(403, "Chỉ Tiên Tri mới được nói kết quả soi");
  }
  return key;
}

function respond(room: Room, state: WerewolfState, userId: string, extra = {}) {
  return NextResponse.json({ room: { ...room, board: JSON.stringify(serializeStateForPlayer(state, userId)) }, now: Date.now(), ...extra });
}

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const userId = user.id;
    const { action, roomId, data = {} } = await req.json();
    if (typeof roomId !== "string" || !roomId) {
      return NextResponse.json({ error: "Thiếu ID phòng đấu" }, { status: 400 });
    }

    if (action === "GET_ROOM") {
      const room = await prisma.gameRoom.findUnique({ where: { id: roomId } });
      const state = readBoard(room);
      // Phần lớn lần tải không có gì phải ghi, nên không cần khóa phòng
      if (!isPhaseOver(state) && !botsCanTalk(state)) return respond(room!, state, userId);
    }

    // Đêm nay nhiều người hành động cùng lúc: khóa phòng để không lượt chọn nào bị ghi đè
    const result = await prisma.$transaction(async (tx) => {
      await lockRoom(tx, roomId);
      const room = await tx.gameRoom.findUnique({ where: { id: roomId } });
      let state = await advance(tx, room!, readBoard(room));
      const changes: { wager?: number } = {};
      let nextRoomId: string | undefined;

      switch (action) {
        case "GET_ROOM":
          if (botsCanTalk(state)) state = tickBots(state);
          break;

        case "READY": {
          requireWaiting(state);
          const player = state.players.find((p) => p.id === userId);
          if (!player) throw new RoomError(400, "Bạn không có trong phòng này");
          player.ready = !player.ready;
          break;
        }

        case "SETTINGS": {
          requireHost(room!, userId);
          requireWaiting(state);
          if (data.discussionMs !== undefined) {
            if (!DISCUSSION_OPTIONS_MS.includes(data.discussionMs)) throw new RoomError(400, "Thời gian thảo luận không hợp lệ");
            state.settings.discussionMs = data.discussionMs;
          }
          if (data.size !== undefined) {
            if (!ROOM_SIZES.includes(data.size)) throw new RoomError(400, "Số người không hợp lệ");
            if (data.size < state.players.length) throw new RoomError(400, `Trong phòng đã có ${state.players.length} người`);
            state.settings.size = data.size;
          }
          break;
        }

        case "START": {
          requireHost(room!, userId);
          requireWaiting(state);
          const humanIds = state.players.map((p) => p.id);
          const size = roomSize(state);
          while (state.players.length < size) state.players.push(createBot(state.players));

          // Thiếu người nên có bot vào thay: trận không tính cược, hoàn lại Trứng đã khóa
          if (humanIds.length < size) {
            if (room!.wager > 0) {
              await tx.user.updateMany({ where: { id: { in: humanIds } }, data: { eggs: { increment: room!.wager } } });
            }
            state.settings.bet = 0;
            changes.wager = 0;
          }
          state = initializeGame(state.players, state.settings);
          break;
        }

        case "NIGHT_ACTION": {
          requirePlaying(state);
          const role = state.secret.roles[userId];
          const { type, targetId } = data;
          const check = validateNightAction(userId, role, type, targetId, state);
          if (!check.valid) throw new RoomError(400, check.error!);

          if (role === "WEREWOLF") {
            (state.secret.wolfVotes ??= {})[userId] = targetId;
            followPack(state, targetId);
          } else if (role === "SEER") {
            state.secret.seerTarget = targetId;
          } else {
            state.secret.guardTarget = targetId;
          }
          if (humanNightActors(state).every((p) => hasActedTonight(state, p.id))) {
            endPhaseNow(state);
            state = await advance(tx, room!, state);
          }
          break;
        }

        case "CHAT":
          requirePlaying(state);
          state = sendChat(state, userId, data);
          break;

        // Đang gõ hoặc đang chọn câu: bot chờ
        case "TYPING":
          if (state.players.some((p) => p.id === userId && p.alive)) holdBots(state);
          break;

        // Muốn bỏ phiếu luôn: mọi người thật còn sống đồng ý thì kết thúc thảo luận
        case "SKIP_TALK": {
          requirePlaying(state);
          if (state.phase !== "DAY_DISCUSSION") throw new RoomError(400, "Không trong thời gian thảo luận");
          const humans = state.players.filter((p) => p.alive && !p.isBot);
          if (!humans.some((p) => p.id === userId)) throw new RoomError(403, "Bạn không thể chọn lúc này");
          state.skipTalk = [...new Set([...(state.skipTalk ?? []), userId])];
          if (humans.every((p) => state.skipTalk!.includes(p.id))) {
            endPhaseNow(state);
            state = await advance(tx, room!, state);
          }
          break;
        }

        case "VOTE": {
          requirePlaying(state);
          const check = validateVoteAction(userId, data.targetId, state);
          if (!check.valid) throw new RoomError(400, check.error!);
          state.votes[userId] = data.targetId;
          if (state.players.every((p) => p.isBot || !p.alive || state.votes[p.id])) {
            endPhaseNow(state);
            state = await advance(tx, room!, state);
          }
          break;
        }

        case "REMATCH": {
          if (state.status !== "FINISHED") throw new RoomError(400, "Trận đấu chưa kết thúc");
          if (!state.players.some((p) => p.id === userId)) throw new RoomError(403, "Bạn không có trong phòng này");
          const profile = await tx.user.findUnique({ where: { id: userId } });
          if (!profile) throw new RoomError(404, "Không tìm thấy hồ sơ người chơi");
          nextRoomId = await joinRematch(tx, { wager: room!.wager, state }, profile);
          state.nextRoomId = nextRoomId;
          break;
        }

        default:
          throw new RoomError(400, "Hành động không hợp lệ");
      }

      const saved = await save(tx, room!, state, changes);
      return { room: saved, state, nextRoomId };
    }, { timeout: 15000 });

    return respond(result.room, result.state, userId, result.nextRoomId ? { nextRoomId: result.nextRoomId } : {});
  } catch (error) {
    if (error instanceof RoomError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Lỗi trong Werewolf API:", error);
    return NextResponse.json({ error: "Có lỗi xảy ra, vui lòng thử lại" }, { status: 500 });
  }
}

function readBoard(room: Room | null): WerewolfState {
  if (!room || room.gameType !== "WEREWOLF") throw new RoomError(404, "Không tìm thấy phòng game Ma Sói");
  const state = JSON.parse(room.board) as WerewolfState;
  // Phòng bị đóng khi bỏ dở (đã hoàn cược): không chơi tiếp, không trả thưởng
  if (room.status === "FINISHED" && state.status !== "FINISHED") {
    throw new RoomError(410, "Phòng này đã đóng vì mọi người rời đi hoặc bỏ dở quá lâu");
  }
  return state;
}

function requireHost(room: Room, userId: string) {
  if (room.playerXId !== userId) throw new RoomError(403, "Chỉ chủ phòng mới có quyền này");
}

function requireWaiting(state: WerewolfState) {
  if (state.status !== "WAITING") throw new RoomError(400, "Trận đấu đã bắt đầu");
}

function requirePlaying(state: WerewolfState) {
  if (state.status !== "PLAYING") throw new RoomError(400, "Trận đấu chưa bắt đầu hoặc đã kết thúc");
}

async function save(tx: Tx, room: Room, state: WerewolfState, changes: { wager?: number }): Promise<Room> {
  const board = JSON.stringify(state);
  if (board === room.board) return room;
  const data = { ...changes, board, status: state.status };
  if (state.status === "FINISHED" && room.status !== "FINISHED") {
    // Dùng update để lib/prisma ghi lịch sử trận
    const wolfId = Object.keys(state.secret.roles).find((id) => state.secret.roles[id] === "WEREWOLF") ?? null;
    return tx.gameRoom.update({ where: { id: room.id }, data: { ...data, winnerId: state.winner === "WEREWOLF" ? wolfId : null } });
  }
  await tx.gameRoom.updateMany({ where: { id: room.id }, data });
  return (await tx.gameRoom.findUnique({ where: { id: room.id } }))!;
}
