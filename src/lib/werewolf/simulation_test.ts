import { initializeGame, moveToNextPhase, tickBots, checkWinCondition } from "./engine";
import { calculateRewards } from "./reward";
import { WerewolfState } from "./types";

function runSingleSimulation(gameId: number): "VILLAGE" | "WEREWOLF" {
  const players = [
    { id: "player_1", username: "Gà Chiến 1 🤖", avatar: "avatar_chicken.png", isBot: true },
    { id: "player_2", username: "Gà Chiến 2 🤖", avatar: "avatar_chicken.png", isBot: true },
    { id: "player_3", username: "Gà Chiến 3 🤖", avatar: "avatar_chicken.png", isBot: true },
    { id: "player_4", username: "Gà Chiến 4 🤖", avatar: "avatar_chicken.png", isBot: true }
  ];

  const settings = {
    bet: 100,
    mode: "BOT" as const
  };

  let state = initializeGame(players, settings);
  // Mark all bots ready
  state.players.forEach(p => { p.ready = true; });
  state.status = "PLAYING";

  let loopCount = 0;
  const maxLoops = 200; // Safeguard against endless loop

  while (state.status === "PLAYING" && loopCount < maxLoops) {
    loopCount++;

    // Force bot actions based on current phase
    if (state.phase === "NIGHT_WOLF" || state.phase === "NIGHT_SEER" || state.phase === "NIGHT_GUARD") {
      state = tickBots(state);
    } else if (state.phase === "DAY_VOTE") {
      state = tickBots(state);
    } else if (state.phase === "DAY_DISCUSSION") {
      // Simulate bots talking 3 times
      for (let c = 0; c < 3; c++) {
        state = tickBots(state);
      }
    }

    // Move to next phase
    state = moveToNextPhase(state);
  }

  if (loopCount >= maxLoops) {
    console.log("=== LOGS CỦA TRẬN ĐẤU LẶP VÔ TẬN ===");
    state.logs.forEach((log, index) => {
      console.log(`[${index}] ${log}`);
    });
    throw new Error(`Game ${gameId} bị lặp vô tận!`);
  }

  if (!state.winner) {
    throw new Error(`Game ${gameId} kết thúc không có người thắng!`);
  }

  const rewards = calculateRewards(state);
  if (rewards.length !== 4) {
    throw new Error(`Game ${gameId} không tạo đủ phần thưởng!`);
  }

  return state.winner;
}

function runAllSimulations() {
  console.log("=== BẮT ĐẦU CHẠY GIẢ LẬP 100 TRẬN MA SÓI (BOT vs BOT) ===");
  let villageWins = 0;
  let werewolfWins = 0;

  for (let i = 1; i <= 100; i++) {
    try {
      const winner = runSingleSimulation(i);
      if (winner === "VILLAGE") villageWins++;
      else if (winner === "WEREWOLF") werewolfWins++;
    } catch (e: any) {
      console.error(`Lỗi tại trận thứ ${i}:`, e.message);
      process.exit(1);
    }
  }

  console.log("=== KẾT QUẢ GIẢ LẬP THÀNH CÔNG ===");
  console.log(`- Phe Dân Làng thắng: ${villageWins} trận`);
  console.log(`- Phe Ma Sói thắng: ${werewolfWins} trận`);
  console.log("- Kiểm thử lặp vô tận & tính toán phần thưởng: ĐẠT CHUẨN (100/100)");
}

runAllSimulations();
