import {
  initGameState,
  summonChicken,
  playSpell,
  equipWeapon,
  equipEquipment,
  setTrap,
  executeAttack,
  endTurn,
  getChickenDamage,
  getDamageReduction,
  getLegalActions,
  getBaiGaBotMove,
  BAI_GA_CARD_POOL,
  createRuntimeCard
} from "./baiGaEngine";

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
  console.log(`✅ PASSED: ${message}`);
}

function runTests() {
  console.log("=== BẮT ĐẦU CHẠY KIỂM THỬ GAME GÀ CHIẾN ===");

  // 1. Khởi tạo game
  const state = initGameState("RANK", ["GRASSLAND", "DUNGEON"], ["DUNGEON", "HEAVEN"]);
  assert(state.activePlayerId === "player1", "Active player ban đầu là player1");
  assert(state.players.player1.hand.length === 5, "Player 1 bắt đầu với 5 lá trên tay");
  assert(state.players.player1.deck.length === 25, "Player 1 có 25 lá trong Deck");
  assert(state.currentSpace === "GRASSLAND", "Không gian bắt đầu mặc định là Grassland");

  // 2. Triệu hồi Gà
  // Để tránh ngẫu nhiên bốc phải Gà độc quyền không gian khác, ta chủ động lấy G01 (Gà Con) để test triệu hồi
  let chickenCard = createRuntimeCard("G01", "player1");
  chickenCard.zone = "HAND";
  state.players.player1.hand.push(chickenCard);
  const chickenInstanceId = chickenCard.instanceId;

  const summonRes = summonChicken(state, "player1", chickenInstanceId);
  assert(state.players.player1.fieldChicken !== null, "Player 1 đã triệu hồi thành công Gà lên sân");
  assert(state.players.player1.fieldChicken!.cardId === chickenCard.cardId, "Gà trên sân khớp cardId");
  assert(!state.players.player1.hand.some(c => c.instanceId === chickenInstanceId), "Thẻ triệu hồi đã rời tay");

  // G01 Gà Con đặc biệt: khi triệu hồi rút 1 lá
  if (chickenCard.cardId === "G01") {
    // Ban đầu 6 lá (5 lá khởi đầu + 1 lá test), triệu hồi 1 còn 5, rút thêm 1 trở lại 6
    assert(state.players.player1.hand.length === 6, "Gà Con kích hoạt hiệu ứng rút 1 lá");
  }

  // 3. Kiểm tra không được triệu hồi Gà thứ 2
  let anotherChicken = createRuntimeCard("G02", "player1");
  anotherChicken.zone = "HAND";
  state.players.player1.hand.push(anotherChicken);

  const doubleSummonRes = summonChicken(state, "player1", anotherChicken.instanceId);
  assert(state.players.player1.fieldChicken!.cardId === chickenCard.cardId, "Không cho phép triệu hồi Gà thứ 2 nếu đã có Gà chính");

  // 4. Kiểm tra Combat (Gà đấu Gà)
  // Thiết lập đối thủ có Gà để tấn công
  const p2Chicken = createRuntimeCard("G07", "player2"); // Gà Đen 3 Damage, 6 HP
  p2Chicken.zone = "FIELD";
  state.players.player2.fieldChicken = p2Chicken;

  // Thiết lập Gà của Player 1 là G02 Gà Trống (3 Damage, 7 HP)
  const p1Chicken = createRuntimeCard("G02", "player1");
  p1Chicken.zone = "FIELD";
  state.players.player1.fieldChicken = p1Chicken;
  // Đặt turn cho phép tấn công
  p1Chicken.summonTurn = 0; // giả lập đã triệu hồi từ turn trước

  // Test: Gà Trống tấn công Gà Đen tại Grassland -> Gà Trống được +1 Damage (ATK = 4)
  assert(getChickenDamage(p1Chicken, "GRASSLAND", p2Chicken) === 4, "Gà Trống được +1 ATK tại Grassland");

  // Thực hiện tấn công
  const atkRes = executeAttack(state, "player1");
  // Sát thương: P1 gây 4 damage lên P2 (HP P2: 6 - 4 = 2). P2 còn sống phản công gây 3 damage lên P1 (HP P1: 7 - 3 = 4)
  assert(state.players.player2.fieldChicken!.currentHp === 2, "Gà Đen nhận 4 sát thương, còn 2 HP");
  assert(state.players.player1.fieldChicken!.currentHp === 4, "Gà Trống nhận 3 phản công, còn 4 HP");

  // Test: Nếu Defender bị hạ bởi đòn đánh -> Không phản công
  const p2LowHpChicken = createRuntimeCard("G01", "player2"); // Gà Con 3 HP
  p2LowHpChicken.zone = "FIELD";
  state.players.player2.fieldChicken = p2LowHpChicken;
  p1Chicken.attackCountThisTurn = 0; // reset lượt đánh
  p1Chicken.currentHp = 4;

  const killAtkRes = executeAttack(state, "player1");
  // P1 gây 4 damage lên P2 (HP P2: 3 - 4 = -1 -> Chết). P2 chết không phản công nên HP P1 vẫn nguyên = 4
  assert(state.players.player2.fieldChicken === null, "Gà Con của đối thủ bị tiêu diệt");
  assert(state.players.player1.fieldChicken!.currentHp === 4, "Gà Trống không nhận phản công do Defender đã bị tiêu diệt");

  // 5. Kiểm tra thay đổi Không gian bằng phép Cổng Không Gian (S06)
  // Thêm lá phép S06 vào tay Player 1
  const spacePortalCard = createRuntimeCard("S06", "player1");
  spacePortalCard.zone = "HAND";
  state.players.player1.hand.push(spacePortalCard);

  // Đổi sang DUNGEON
  const spaceRes = playSpell(state, "player1", spacePortalCard.instanceId, "DUNGEON");
  assert(state.currentSpace === "DUNGEON", "Không gian đã đổi thành công sang Dungeon bằng Spell");

  // 6. Kiểm tra Gà phụ thuộc Không Gian mất hiệu ứng ở sai không gian
  // Gà Trống (G02) ở Dungeon sẽ không còn được +1 ATK khi tấn công
  assert(getChickenDamage(p1Chicken, state.currentSpace) === 3, "Gà Trống không còn được +1 ATK ở Dungeon");

  // Gà Đen (G07) ở Dungeon khi HP <= 3 được +2 Damage (HP hiện tại 6)
  const blackChicken = createRuntimeCard("G07", "player1");
  blackChicken.zone = "FIELD";
  blackChicken.currentHp = 3;
  assert(getChickenDamage(blackChicken, "DUNGEON") === 5, "Gà Đen kích hoạt +2 Damage ở Dungeon khi HP <= 3");
  assert(getChickenDamage(blackChicken, "HEAVEN") === 3, "Gà Đen ở Heaven mất hiệu ứng tăng Damage dù HP <= 3");

  // 7. Thay Gà (S03) và giữ lại 1 Equipment
  const p1ChickenToReplace = createRuntimeCard("G02", "player1");
  p1ChickenToReplace.zone = "FIELD";
  state.players.player1.fieldChicken = p1ChickenToReplace;

  // Lắp 2 trang bị cho gà này
  const w1 = createRuntimeCard("W01", "player1");
  w1.zone = "FIELD";
  p1ChickenToReplace.weapon = w1;

  const e1 = createRuntimeCard("E01", "player1");
  e1.zone = "FIELD";
  p1ChickenToReplace.equipment.push(e1);

  // Thêm phép thay gà vào tay
  const replaceSpellCard = createRuntimeCard("S03", "player1");
  replaceSpellCard.zone = "HAND";
  state.players.player1.hand.push(replaceSpellCard);

  // Kích hoạt thay gà và giữ lại E01 (Mũ sắt)
  playSpell(state, "player1", replaceSpellCard.instanceId, undefined, e1.instanceId);
  assert(state.players.player1.fieldChicken === null, "Gà chính đã rời sân");
  assert(state.players.player1.hand.some(c => c.cardId === "E01"), "Mũ Sắt (E01) được đưa về tay người chơi");
  assert(state.players.player1.graveyard.some(c => c.cardId === "W01"), "Mỏ Thép (W01) không được giữ nên bị gửi vào Mộ");

  // 8. Test Gà Quỷ tăng damage
  const demonChicken = createRuntimeCard("G10", "player1");
  demonChicken.zone = "FIELD";
  state.players.player1.fieldChicken = demonChicken;
  state.currentSpace = "DUNGEON";

  assert(getChickenDamage(demonChicken, "DUNGEON") === 2, "Gà Quỷ ban đầu có 2 Damage");

  // Đổi lượt để kích hoạt start of turn
  endTurn(state); // p1 -> p2
  endTurn(state); // p2 -> p1 (lượt mới cho p1)
  assert(state.players.player1.fieldChicken!.demonBonus === 1, "Demon bonus tăng thêm 1");
  assert(getChickenDamage(state.players.player1.fieldChicken!, "DUNGEON") === 3, "Gà Quỷ có 3 Damage ở lượt thứ hai");

  // 9. Test Bot AI hoạt động không crash
  const botAction = getBaiGaBotMove(state, "player1", "HARD");
  assert(botAction !== null, "Bot AI tính toán thành công nước đi hợp lệ");

  // 10. Test Gà Hộ Mệnh (G16) miễn sát thương đúng 1 lần duy nhất trong ván
  const p1Guardian = createRuntimeCard("G16", "player1"); // Gà Hộ Mệnh 7 HP
  p1Guardian.zone = "FIELD";
  state.players.player1.fieldChicken = p1Guardian;
  state.players.player1.guardianChickenUsed = false;

  const p2Attacker = createRuntimeCard("G02", "player2"); // Gà Trống 3 Damage
  p2Attacker.zone = "FIELD";
  p2Attacker.summonTurn = 0; // cho phép attack
  state.players.player2.fieldChicken = p2Attacker;

  // Lượt của Player 2 để tấn công Player 1
  state.activePlayerId = "player2";
  state.currentSpace = "HEAVEN"; // không gian phù hợp cho G16 nhưng G16 có normal spaceBehavior

  // Phát 1: Chặn damage, guardianChickenUsed = true
  assert(state.players.player1.guardianChickenUsed === false, "Gà Hộ Mệnh chưa kích hoạt ban đầu");
  executeAttack(state, "player2");
  assert(state.players.player1.fieldChicken!.currentHp === 7, "Gà Hộ Mệnh miễn sát thương lần 1 (HP giữ nguyên 7)");
  assert(state.players.player1.guardianChickenUsed, "Gà Hộ Mệnh đánh dấu đã sử dụng");

  // Reset attack count của Gà Trống để tấn công tiếp phát thứ 2
  state.players.player2.fieldChicken!.attackCountThisTurn = 0;
  state.players.player2.fieldChicken!.hasAttackedThisTurn = false;

  // Phát 2: Nhận damage bình thường, không chặn nữa
  executeAttack(state, "player2");
  assert(state.players.player1.fieldChicken!.currentHp === 4, "Gà Hộ Mệnh không chặn sát thương lần 2 (HP giảm từ 7 còn 4)");
  assert(state.players.player1.guardianChickenUsed, "Gà Hộ Mệnh vẫn giữ trạng thái đã sử dụng");

  // 11. Test Súng Bắp (W05)
  // Setup: Player 1 có Gà được trang bị Súng Bắp (W05).
  // Test 1: Súng Bắp chặn sát thương trực tiếp lên người chơi
  const stateCorn = initGameState("FRIEND_LOSE", ["GRASSLAND", "DUNGEON"], ["DUNGEON", "HEAVEN"]);
  const p1ChickenCorn = createRuntimeCard("G16", "player1"); // 7 HP
  const wCorn = createRuntimeCard("W05", "player1"); // Súng Bắp
  p1ChickenCorn.weapon = wCorn;
  stateCorn.players.player1.fieldChicken = p1ChickenCorn;
  stateCorn.players.player1.hp = 20;

  const p2ChickenCorn = createRuntimeCard("G02", "player2"); // 6 HP, 3 ATK
  stateCorn.players.player2.fieldChicken = p2ChickenCorn;
  stateCorn.players.player2.fieldChicken.weapon = wCorn; // Player 2 có Súng Bắp để tấn công trực tiếp Player 1

  stateCorn.activePlayerId = "player2";
  stateCorn.currentSpace = "HEAVEN";
  executeAttack(stateCorn, "player2");
  assert(stateCorn.players.player1.hp === 20, "Test 1: Súng Bắp chặn sát thương trực tiếp lên người chơi (HP giữ nguyên 20)");
  assert(stateCorn.players.player1.fieldChicken!.currentHp === 7, "Test 1: Gà của Player 1 không bị mất HP");

  // Test 2: Sát thương đánh vào Gà -> Súng Bắp không chặn
  const stateCorn2 = initGameState("FRIEND_LOSE", ["GRASSLAND", "DUNGEON"], ["DUNGEON", "HEAVEN"]);
  const p1ChickenCorn2 = createRuntimeCard("G16", "player1");
  p1ChickenCorn2.weapon = wCorn;
  stateCorn2.players.player1.fieldChicken = p1ChickenCorn2;
  stateCorn2.players.player1.hp = 20;

  const p2ChickenCorn2 = createRuntimeCard("G02", "player2");
  stateCorn2.players.player2.fieldChicken = p2ChickenCorn2;
  stateCorn2.activePlayerId = "player2";
  stateCorn2.currentSpace = "HEAVEN";
  stateCorn2.players.player1.guardianChickenUsed = true; // Bỏ qua Gà Hộ Mệnh

  executeAttack(stateCorn2, "player2");
  assert(stateCorn2.players.player1.hp === 20, "Test 2: HP của Player 1 vẫn là 20");
  assert(stateCorn2.players.player1.fieldChicken!.currentHp === 4, "Test 2: Gà của Player 1 nhận đủ 3 damage (HP còn 4)");

  // Test 3: Đòn đánh gây damage cho cả người chơi và Gà (Bom Trứng W04)
  const stateCorn3 = initGameState("FRIEND_LOSE", ["GRASSLAND", "DUNGEON"], ["DUNGEON", "HEAVEN"]);
  const p1ChickenCorn3 = createRuntimeCard("G16", "player1");
  p1ChickenCorn3.weapon = wCorn;
  stateCorn3.players.player1.fieldChicken = p1ChickenCorn3;
  stateCorn3.players.player1.hp = 20;

  const p2ChickenCorn3 = createRuntimeCard("G02", "player2");
  const wEggBomb = createRuntimeCard("W04", "player2");
  p2ChickenCorn3.weapon = wEggBomb;
  stateCorn3.players.player2.fieldChicken = p2ChickenCorn3;

  stateCorn3.activePlayerId = "player2";
  stateCorn3.currentSpace = "HEAVEN";
  stateCorn3.players.player1.guardianChickenUsed = true; // Bỏ qua Gà Hộ Mệnh

  executeAttack(stateCorn3, "player2");
  assert(stateCorn3.players.player1.hp === 20, "Test 3: Súng Bắp chặn sát thương lan trực tiếp từ Bom Trứng (HP giữ nguyên 20)");
  assert(stateCorn3.players.player1.fieldChicken!.currentHp === 4, "Test 3: Gà của Player 1 vẫn nhận đủ 3 damage từ đòn tấn công (HP còn 4)");

  console.log("=== TẤT CẢ KIỂM THỬ ĐÃ THÀNH CÔNG! GÀ CHIẾN ENGINE CHUẨN ĐÚNG LUẬT SPEC! ===");
}

try {
  runTests();
} catch (e: any) {
  console.error("❌ KIỂM THỬ THẤT BẠI:");
  console.error(e.stack || e);
  process.exit(1);
}
