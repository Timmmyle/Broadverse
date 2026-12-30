import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { parseWager } from "@/lib/economy";
import { toClientRoom } from "@/lib/roomView";
import { initializeGame } from "@/lib/werewolf/engine";

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = user.id;
    const { gameType, wager, forceBot } = await req.json(); // gameType: "TIC_TAC_TOE", "CARO", "BATTLESHIP" hoặc "BAU_CUA", wager: 0, 10, 50, 100, 999999

    if (!["TIC_TAC_TOE", "CARO", "BATTLESHIP", "BAU_CUA", "O_AN_QUAN", "WEREWOLF", "BAI_GA"].includes(gameType)) {
      return NextResponse.json({ error: "Loại game không hợp lệ" }, { status: 400 });
    }

    const requestedWager = parseWager(gameType, wager);
    if (requestedWager === null) {
      return NextResponse.json({ error: "Mức cược không hợp lệ" }, { status: 400 });
    }
    // Bot không góp Trứng nên trận có bot luôn cược 0 (Bầu Cua chơi với nhà cái, wager chỉ là giới hạn)
    const numericWager = forceBot && gameType !== "BAU_CUA" ? 0 : requestedWager;

    // --- LOGIC GHÉP TRẬN CHO MA SÓI (WEREWOLF) ---
    if (gameType === "WEREWOLF") {
      // 1. Kiểm tra xem người chơi đã có phòng đấu Ma Sói nào đang hoạt động không
      const activeRoom = await prisma.gameRoom.findFirst({
        where: {
          gameType: "WEREWOLF",
          status: "PLAYING",
          OR: [
            { playerXId: userId },
            { playerOId: userId },
            { player3Id: userId },
            { player4Id: userId }
          ]
        }
      });

      if (activeRoom) {
        return NextResponse.json({ matched: true, room: toClientRoom(activeRoom, userId) });
      }

      // 2. Lấy thông tin user hiện tại để kiểm tra eggs và level
      const profile = await prisma.user.findUnique({
        where: { id: userId },
      });

      if (!profile) {
        return NextResponse.json({ error: "Không tìm thấy hồ sơ người chơi" }, { status: 404 });
      }

      if (profile.eggs < numericWager) {
        return NextResponse.json({ error: "Bạn không đủ Trứng để tham gia mức cược này" }, { status: 400 });
      }

      const userElo = profile.eloWerewolf ?? 100;

      // 3. Đánh giá khoảng thời gian chờ để mở rộng khoảng ELO
      const existingQueue = await prisma.matchmakingQueue.findUnique({
        where: { playerId: userId }
      });
      const elapsedSeconds = existingQueue ? (Date.now() - existingQueue.createdAt.getTime()) / 1000 : 0;
      const eloRange = (elapsedSeconds >= 4 || forceBot) ? 500 : 300;

      console.log(`[Werewolf Matchmaking] player=${profile.username} elo=${userElo} wager=${numericWager} forceBot=${forceBot} elapsedSeconds=${elapsedSeconds.toFixed(1)} eloRange=${eloRange}`);

      // Chạy Transaction để tránh race condition
      const result = await prisma.$transaction(async (tx) => {
        // Lấy danh sách ID những người chơi bị chặn (BLOCKED)
        const blockedRelations = await tx.friendship.findMany({
          where: {
            OR: [
              { userId: userId },
              { friendId: userId }
            ],
            status: "BLOCKED"
          },
          select: {
            userId: true,
            friendId: true
          }
        });
        const blockedIds = blockedRelations.map(r => r.userId === userId ? r.friendId : r.userId);

        if (forceBot) {
          // forceBot = true: Gom tất cả người chơi thật đang có trong hàng chờ và bù Bot
          const candidates = await tx.matchmakingQueue.findMany({
            where: {
              gameType: "WEREWOLF",
              wager: numericWager,
              playerId: { notIn: [userId, ...blockedIds] }
            },
            orderBy: { createdAt: "asc" },
            take: 3
          });

          const matchedHumans: any[] = [];
          for (const cand of candidates) {
            const candProfile = await tx.user.findUnique({
              where: { id: cand.playerId }
            });
            if (candProfile && candProfile.eggs >= numericWager) {
              matchedHumans.push({
                id: cand.playerId,
                username: candProfile.username,
                avatar: candProfile.avatarUrl || "avatar_chicken.png",
                isBot: false,
                elo: candProfile.eloWerewolf ?? 100
              });
            } else {
              await tx.matchmakingQueue.delete({
                where: { id: cand.id }
              });
            }
          }

          const matchedPlayerIds = [userId, ...matchedHumans.map(h => h.id)];

          // 1. Kiểm tra xem có người chơi nào đã ở trong phòng đấu khác đang hoạt động không
          const activeRoom = await tx.gameRoom.findFirst({
            where: {
              gameType: "WEREWOLF",
              status: "PLAYING",
              OR: [
                { playerXId: { in: matchedPlayerIds } },
                { playerOId: { in: matchedPlayerIds } },
                { player3Id: { in: matchedPlayerIds } },
                { player4Id: { in: matchedPlayerIds } }
              ]
            }
          });

          if (activeRoom) {
            throw new Error("RETRY_MATCHMAKING");
          }

          // 2. Xóa các candidates khỏi queue và kiểm tra xem có bị giành mất không
          if (matchedHumans.length > 0) {
            const deletedQueue = await tx.matchmakingQueue.deleteMany({
              where: { playerId: { in: matchedHumans.map(h => h.id) } }
            });
            if (deletedQueue.count !== matchedHumans.length) {
              throw new Error("RETRY_MATCHMAKING");
            }
          }

          // Xóa bản thân khỏi queue
          await tx.matchmakingQueue.deleteMany({
            where: { playerId: userId }
          });

          // Khóa tiền cược của các người chơi
          if (numericWager > 0) {
            for (const pid of matchedPlayerIds) {
              await tx.user.update({
                where: { id: pid },
                data: { eggs: { decrement: numericWager } }
              });
            }
          }
          // Tạo Bot cho các slot còn thiếu
          const totalBotsNeeded = 4 - matchedPlayerIds.length;
          const botPlayers: any[] = [];
          const excludeNames = ["BOT AI", profile.username, ...matchedHumans.map(h => h.username)];
          const HUMAN_LIKE_BOT_NAMES = [
            "lang_la_vo_dich", "gacon_lon_ton", "wolf_hunter_99", "sieu_nhan_ga", 
            "chien_binh_rung", "gaumap_map", "thongoc_dethuong", "meomuop_chay", 
            "ga_sieu_quay", "tra_sua_22", "khoai_tay_lac", "ga_quay_lu",
            "anh_hung_ga", "ga_tay_nho", "thich_an_ga", "dau_truong_ga",
            "ga_chien_than", "ga_bop_team", "cao_thu_ma_soi", "dan_choi_ga",
            "ga_nha_que", "ga_huyen_thoai", "ga_an_dem", "ga_di_ngu"
          ];

          for (let i = 0; i < totalBotsNeeded; i++) {
            const availableNames = HUMAN_LIKE_BOT_NAMES.filter(name => !excludeNames.includes(name));
            const name = availableNames.length > 0 ? availableNames[Math.floor(Math.random() * availableNames.length)] : `player_${Math.random().toString(36).substring(2, 7)}`;
            excludeNames.push(name);
            const botId = `bot_${Math.random().toString(36).substring(2, 9)}`;
            botPlayers.push({
              id: botId,
              username: name,
              avatar: "avatar_chicken.png",
              isBot: true,
              alive: true,
              ready: true,
              marked: false
            });
          }

          const allGamePlayers = [
            {
              id: userId,
              username: profile.username,
              avatar: profile.avatarUrl || "avatar_chicken.png",
              isBot: false,
              ready: true,
              alive: true,
              marked: false
            },
            ...matchedHumans.map(h => ({
              id: h.id,
              username: h.username,
              avatar: h.avatar,
              isBot: false,
              ready: true,
              alive: true,
              marked: false
            })),
            ...botPlayers
          ];
          const initialBoard = JSON.stringify(initializeGame(allGamePlayers, { bet: numericWager, mode: "RANDOM" }));

          const updateData: any = {
            gameType: "WEREWOLF",
            status: "PLAYING",
            playerXId: userId,
            wager: numericWager,
            board: initialBoard
          };
          if (matchedHumans[0]) updateData.playerOId = matchedHumans[0].id;
          if (matchedHumans[1]) updateData.player3Id = matchedHumans[1].id;
          if (matchedHumans[2]) updateData.player4Id = matchedHumans[2].id;

          const room = await tx.gameRoom.create({
            data: updateData
          });

          console.log(`[Werewolf Matchmaking] Created game with bots. roomId=${room.id} humans=${matchedPlayerIds.length} bots=${totalBotsNeeded}`);

          return { matched: true, room };
        } else {
          // forceBot = false: Tìm đủ 3 người chơi thật tương thích ELO
          const candidates = await tx.matchmakingQueue.findMany({
            where: {
              gameType: "WEREWOLF",
              wager: numericWager,
              playerId: { notIn: [userId, ...blockedIds] }
            },
            orderBy: { createdAt: "asc" }
          });

          const compatibleHumans: any[] = [];
          for (const cand of candidates) {
            const candProfile = await tx.user.findUnique({
              where: { id: cand.playerId }
            });
            if (candProfile && candProfile.eggs >= numericWager) {
              const candElo = candProfile.eloWerewolf ?? 100;
              if (Math.abs(candElo - userElo) <= eloRange) {
                compatibleHumans.push({
                  id: cand.playerId,
                  username: candProfile.username,
                  avatar: candProfile.avatarUrl || "avatar_chicken.png",
                  isBot: false,
                  queueId: cand.id
                });
              }
            } else {
              await tx.matchmakingQueue.delete({
                where: { id: cand.id }
              });
            }
            if (compatibleHumans.length === 3) break;
          }

          if (compatibleHumans.length === 3) {
            // Đủ 4 người chơi thật! Tiến hành tạo phòng trực tuyến
            const matchedPlayerIds = [userId, ...compatibleHumans.map(h => h.id)];

            // 1. Kiểm tra xem có người chơi nào đã ở trong phòng đấu khác đang hoạt động không
            const activeRoom = await tx.gameRoom.findFirst({
              where: {
                gameType: "WEREWOLF",
                status: "PLAYING",
                OR: [
                  { playerXId: { in: matchedPlayerIds } },
                  { playerOId: { in: matchedPlayerIds } },
                  { player3Id: { in: matchedPlayerIds } },
                  { player4Id: { in: matchedPlayerIds } }
                ]
              }
            });

            if (activeRoom) {
              throw new Error("RETRY_MATCHMAKING");
            }

            // 2. Xóa các candidates khỏi queue và kiểm tra xem có bị giành mất không
            const deletedQueue = await tx.matchmakingQueue.deleteMany({
              where: { playerId: { in: compatibleHumans.map(h => h.id) } }
            });
            if (deletedQueue.count !== 3) {
              throw new Error("RETRY_MATCHMAKING");
            }

            // Xóa bản thân khỏi queue
            await tx.matchmakingQueue.deleteMany({
              where: { playerId: userId }
            });

            // Khóa tiền cược của các người chơi
            if (numericWager > 0) {
              for (const pid of matchedPlayerIds) {
                await tx.user.update({
                  where: { id: pid },
                  data: { eggs: { decrement: numericWager } }
                });
              }
            }

            const allGamePlayers = [
              {
                id: userId,
                username: profile.username,
                avatar: profile.avatarUrl || "avatar_chicken.png",
                isBot: false,
                ready: true,
                alive: true,
                marked: false
              },
              ...compatibleHumans.map(h => ({
                id: h.id,
                username: h.username,
                avatar: h.avatar,
                isBot: false,
                ready: true,
                alive: true,
                marked: false
              }))
            ];

            const { initializeGame } = await import("@/lib/werewolf/engine");
            const initialBoard = JSON.stringify(initializeGame(allGamePlayers, { bet: numericWager, mode: "RANDOM" }));

            const updateData: any = {
              gameType: "WEREWOLF",
              status: "PLAYING",
              playerXId: userId,
              playerOId: compatibleHumans[0].id,
              player3Id: compatibleHumans[1].id,
              player4Id: compatibleHumans[2].id,
              wager: numericWager,
              board: initialBoard
            };

            const room = await tx.gameRoom.create({
              data: updateData
            });

            console.log(`[Werewolf Matchmaking] Created 4-human game. roomId=${room.id}`);

            return { matched: true, room };
          } else {
            // Không đủ người, tự đưa mình vào hàng chờ
            await tx.matchmakingQueue.upsert({
              where: { playerId: userId },
              update: {
                gameType: "WEREWOLF",
                level: profile.level,
                wager: numericWager,
                createdAt: new Date(),
              },
              create: {
                playerId: userId,
                gameType: "WEREWOLF",
                level: profile.level,
                wager: numericWager,
              },
            });

            return { matched: false };
          }
        }
      });

      return NextResponse.json("room" in result && result.room ? { ...result, room: toClientRoom(result.room, userId) } : result);
    }

    // --- LOGIC GHÉP TRẬN CHO BẦU CUA TÔM CÁ (Hỗ trợ 4 người chơi) ---
    if (gameType === "BAU_CUA") {
      // 1. Kiểm tra phòng hoạt động hiện tại
      const activeRoom = await prisma.gameRoom.findFirst({
        where: {
          gameType: "BAU_CUA",
          status: { in: ["PLAYING", "WAITING"] },
          OR: [
            { playerXId: userId },
            { playerOId: userId },
            { player3Id: userId },
            { player4Id: userId }
          ]
        }
      });

      if (activeRoom) {
        return NextResponse.json({ matched: true, room: toClientRoom(activeRoom, userId) });
      }

      // 2. Lấy hồ sơ người chơi
      const profile = await prisma.user.findUnique({
        where: { id: userId },
      });

      if (!profile) {
        return NextResponse.json({ error: "Không tìm thấy hồ sơ người chơi" }, { status: 404 });
      }

      if (profile.eggs < 1) {
        return NextResponse.json({ error: "Bạn cần ít nhất 1 Coin để tham gia chơi Bầu Cua" }, { status: 400 });
      }

      // 3. Tìm phòng WAITING trống chỗ
      const openRoom = await prisma.gameRoom.findFirst({
        where: {
          gameType: "BAU_CUA",
          status: "WAITING",
          wager: numericWager,
          playerXId: { not: userId },
          OR: [
            { playerOId: null },
            { player3Id: null },
            { player4Id: null }
          ]
        },
        orderBy: { createdAt: "asc" }
      });

      if (openRoom) {
        try {
          const updatedRoom = await prisma.$transaction(async (tx) => {
            const roomToJoin = await tx.gameRoom.findUnique({
              where: { id: openRoom.id }
            });

            if (!roomToJoin || roomToJoin.status !== "WAITING") {
              throw new Error("ROOM_CLOSED");
            }

            let joinField: "playerOId" | "player3Id" | "player4Id" | null = null;
            if (!roomToJoin.playerOId) joinField = "playerOId";
            else if (!roomToJoin.player3Id) joinField = "player3Id";
            else if (!roomToJoin.player4Id) joinField = "player4Id";

            if (!joinField) {
              throw new Error("ROOM_FULL");
            }

            let boardObj: any = { players: [], status: "WAITING", betLimit: numericWager, bets: {}, dice: [], history: [] };
            try {
              boardObj = JSON.parse(roomToJoin.board);
            } catch (e) {}

            if (!boardObj.players.some((p: any) => p.id === userId)) {
              boardObj.players.push({
                id: userId,
                username: profile.username,
                avatarUrl: profile.avatarUrl,
                ready: false
              });
            }

            return await tx.gameRoom.update({
              where: { id: roomToJoin.id },
              data: {
                [joinField]: userId,
                board: JSON.stringify(boardObj)
              }
            });
          });

          return NextResponse.json({ matched: true, room: toClientRoom(updatedRoom, userId) });
        } catch (err: any) {
          if (err.message === "ROOM_CLOSED" || err.message === "ROOM_FULL") {
            // Thử lại hoặc chạy tiếp để tạo phòng mới
          } else {
            throw err;
          }
        }
      }

      // Tạo phòng mới làm host
      const boardObj = {
        players: [
          {
            id: userId,
            username: profile.username,
            avatarUrl: profile.avatarUrl,
            ready: false
          }
        ],
        status: "WAITING",
        betLimit: numericWager,
        bets: {},
        dice: [],
        history: []
      };

      const newRoom = await prisma.gameRoom.create({
        data: {
          gameType: "BAU_CUA",
          status: "WAITING",
          playerXId: userId,
          board: JSON.stringify(boardObj),
          wager: numericWager
        }
      });

      return NextResponse.json({ matched: true, room: toClientRoom(newRoom, userId) });
    }

    // Kiểm tra xem người chơi đã có phòng đấu mới tạo nào đang hoạt động không
    const activeRoom = await prisma.gameRoom.findFirst({
      where: {
        OR: [
          { playerXId: userId },
          { playerOId: userId }
        ],
        status: { in: ["PLAYING", "WAITING"] },
        createdAt: { gte: new Date(Date.now() - 30 * 1000) } // Trong vòng 30 giây gần nhất
      },
      orderBy: { createdAt: "desc" }
    });

    if (activeRoom) {
      return NextResponse.json({ matched: true, room: toClientRoom(activeRoom, userId) });
    }

    // Lấy thông tin user hiện tại để kiểm tra eggs và level
    const profile = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!profile) {
      return NextResponse.json({ error: "Không tìm thấy hồ sơ người chơi" }, { status: 404 });
    }

    if (profile.eggs < numericWager) {
      return NextResponse.json({ error: "Bạn không đủ Trứng để tham gia mức cược này" }, { status: 400 });
    }

    const userLevel = profile.level;

    // --- Fast path cho đấu Bot (Luôn buộc đấu Bot với game BAI_GA) ---
    if (forceBot || gameType === "BAI_GA") {
      // Xóa bản thân khỏi hàng chờ nếu có
      await prisma.matchmakingQueue.deleteMany({
        where: { playerId: userId }
      });

      // Khóa tiền cược của người chơi
      if (numericWager > 0) {
        await prisma.user.update({
          where: { id: userId },
          data: { eggs: { decrement: numericWager } }
        });
      }

      // Khởi tạo bàn cờ
      let initialBoard = "";
      if (gameType === "BATTLESHIP") {
        initialBoard = JSON.stringify({
          phase: "PLACEMENT",
          shipsX: "",
          shipsO: "",
          readyX: false,
          readyO: false,
          shotsX: [],
          shotsO: [],
          sunkX: [],
          sunkO: [],
          clusterChargeX: 0,
          clusterChargeO: 0,
          crossChargeX: 0,
          crossChargeO: 0,
          radarX: 1,
          radarO: 1,
          radarResultsX: [],
          radarResultsO: []
        });
      } else if (gameType === "O_AN_QUAN") {
        const { createInitialGameState } = await import("@/lib/oAnQuanEngine");
        initialBoard = JSON.stringify(createInitialGameState());
      } else {
        const boardSize = gameType === "TIC_TAC_TOE" ? 9 : 144;
        initialBoard = JSON.stringify(Array(boardSize).fill(""));
      }

      // Đảm bảo user "bot" tồn tại trong DB để thỏa mãn quan hệ khóa ngoại (Foreign Key)
      await prisma.user.upsert({
        where: { id: "bot" },
        update: { username: "BOT AI", isGuest: true },
        create: {
          id: "bot",
          username: "BOT AI",
          email: "bot@vuiga.com",
          isGuest: true,
          eggs: 0,
          level: 1,
        }
      });

      // Tạo phòng game đấu với Bot
      const room = await prisma.gameRoom.create({
        data: {
          gameType,
          status: gameType === "BATTLESHIP" ? "WAITING" : "PLAYING",
          playerXId: userId,
          playerOId: "bot",
          turnPlayerId: gameType === "BATTLESHIP" ? null : userId,
          board: initialBoard,
          wager: numericWager,
        },
      });

      return NextResponse.json({ matched: true, room: toClientRoom(room, userId) });
    }

    // Chạy Transaction để tránh race condition khi hai người cùng ghép trận một lúc
    const result = await prisma.$transaction(async (tx) => {
      // Lấy danh sách ID những người chơi có liên hệ BLOCKED với userId hiện tại
      const blockedRelations = await tx.friendship.findMany({
        where: {
          OR: [
            { userId: userId },
            { friendId: userId }
          ],
          status: "BLOCKED"
        },
        select: {
          userId: true,
          friendId: true
        }
      });
      const blockedIds = blockedRelations.map(r => r.userId === userId ? r.friendId : r.userId);

      // Tìm đối thủ trong hàng chờ thỏa mãn điều kiện
      // - Cùng loại game
      // - Cùng mức cược
      // - Không phải bản thân và không nằm trong danh sách chặn (BLOCKED)
      // - Chênh lệch level tối đa 3 cấp
      const opponent = await tx.matchmakingQueue.findFirst({
        where: {
          gameType,
          wager: numericWager,
          playerId: { notIn: [userId, ...blockedIds] },
          level: {
            gte: userLevel - 3,
            lte: userLevel + 3,
          },
        },
        orderBy: { createdAt: "asc" }, // Ưu tiên người chờ lâu nhất
      });

      if (opponent) {
        // Kiểm tra xem đối thủ còn đủ tiền cược không (đề phòng trường hợp tiêu hết coin khi đang chờ)
        const opponentProfile = await tx.user.findUnique({
          where: { id: opponent.playerId },
        });

        if (!opponentProfile || opponentProfile.eggs < numericWager) {
          // Đối thủ không đủ điều kiện cược nữa, xóa hàng chờ của họ và tìm tiếp
          await tx.matchmakingQueue.delete({
            where: { id: opponent.id },
          });
          throw new Error("RETRY_MATCHMAKING"); // Ném lỗi để rollback và client có thể thử lại
        }

        // Xóa đối thủ khỏi hàng chờ
        await tx.matchmakingQueue.delete({
          where: { id: opponent.id },
        });

        // Khóa tiền cược của cả hai người chơi
        if (numericWager > 0) {
          await tx.user.update({
            where: { id: userId },
            data: { eggs: { decrement: numericWager } },
          });
          await tx.user.update({
            where: { id: opponent.playerId },
            data: { eggs: { decrement: numericWager } },
          });
        }

        // Quyết định ngẫu nhiên ai đi trước (X đi trước, O đi sau)
        const isXFirst = Math.random() > 0.5;
        const playerXId = isXFirst ? opponent.playerId : userId;
        const playerOId = isXFirst ? userId : opponent.playerId;

        let initialBoard = "";
        if (gameType === "BATTLESHIP") {
          initialBoard = JSON.stringify({
            phase: "PLACEMENT",
            shipsX: "",
            shipsO: "",
            readyX: false,
            readyO: false,
            shotsX: [],
            shotsO: [],
            sunkX: [],
            sunkO: [],
            clusterChargeX: 0,
            clusterChargeO: 0,
            crossChargeX: 0,
            crossChargeO: 0,
            radarX: 1,
            radarO: 1,
            radarResultsX: [],
            radarResultsO: []
          });
        } else if (gameType === "O_AN_QUAN") {
          const { createInitialGameState } = await import("@/lib/oAnQuanEngine");
          initialBoard = JSON.stringify(createInitialGameState());
        } else {
          const boardSize = gameType === "TIC_TAC_TOE" ? 9 : 144;
          initialBoard = JSON.stringify(Array(boardSize).fill(""));
        }

        // Tạo phòng game đấu trực tuyến
        const room = await tx.gameRoom.create({
          data: {
            gameType,
            status: gameType === "BATTLESHIP" ? "WAITING" : "PLAYING",
            playerXId,
            playerOId,
            turnPlayerId: gameType === "BATTLESHIP" ? null : playerXId,
            board: initialBoard,
            wager: numericWager,
          },
        });

        return { matched: true, room };
      } else {
        // Không tìm thấy đối thủ, đưa mình vào hàng chờ
        const queueEntry = await tx.matchmakingQueue.upsert({
          where: { playerId: userId },
          update: {
            gameType,
            level: userLevel,
            wager: numericWager,
            createdAt: new Date(),
          },
          create: {
            playerId: userId,
            gameType,
            level: userLevel,
            wager: numericWager,
          },
        });

        return { matched: false, queueEntry };
      }
    });

    return NextResponse.json("room" in result && result.room ? { ...result, room: toClientRoom(result.room, userId) } : result);
  } catch (error: any) {
    if (error.message === "RETRY_MATCHMAKING" || error.code === "P2025") {
      // Gợi ý gọi ghép trận lại (client tự động gọi lại)
      return NextResponse.json({ matched: false, retry: true });
    }
    console.error("Lỗi ghép trận:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
