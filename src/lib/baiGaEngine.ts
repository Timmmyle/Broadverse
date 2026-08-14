/**
 * GÀ CHIẾN — CORE GAME ENGINE (PURE TYPESCRIPT)
 * Vuiga.com - Card Game Chiến Thuật 1v1
 */

// ============================================================================
// 1. INTERFACES & DEFINITIONS
// ============================================================================

export type CardType = "CHICKEN" | "SPELL" | "WEAPON" | "EQUIPMENT" | "TRAP";
export type SpaceType = "GRASSLAND" | "DUNGEON" | "HEAVEN" | "ALL";
export type ZoneType = "DECK" | "HAND" | "FIELD" | "GRAVEYARD" | "BANISHED";

export interface CardDefinition {
  cardId: string;
  name: string;
  type: CardType;
  space: SpaceType;
  damage: number;
  maxHp: number;
  special: string;
  availability: "ADAPTIVE" | "SPACE_DEPENDENT" | "SPACE_EXCLUSIVE" | "NONE";
  afterAction: "CONTINUE" | "END_TURN";
  boss?: boolean;

  // --- HỆ THỐNG THÔNG TIN CHI TIẾT ---
  description: string;
  effectText: string;
  condition: string;
  usageText: string;
  continueAfterUse: boolean;
  spaceBehavior: "NORMAL" | "SPACE_DEPENDENT" | "SPACE_EXCLUSIVE";
}

export interface CardRuntimeState {
  instanceId: string;
  cardId: string;
  ownerId: string;
  zone: ZoneType;
  currentDamage: number;
  currentHp: number;
  maxHp: number;
  attackCountThisTurn: number;
  hasAttackedThisTurn: boolean;
  weapon: CardRuntimeState | null; // 1 Weapon
  equipment: CardRuntimeState[]; // Tối đa 2 Equipments
  temporaryDamageBonus: number; // Tiến Hóa, Cuồng Chiến...
  temporaryDamageReduction: number;
  activeEffects: string[];
  disabledEffects: string[];
  summonTurn: number;
  lastAttackTurn: number;
  demonBonus?: number; // Chỉ dành cho Gà Quỷ (G10)
  guardianTriggered?: boolean; // Chỉ dành cho Gà Hộ Mệnh (G16)
  phoenixReviveTurn?: number | null; // Chỉ dành cho Phượng Hoàng (G18)
}

export interface PlayerRuntimeState {
  playerId: string;
  hp: number;
  maxHp: number;
  deck: CardRuntimeState[];
  hand: CardRuntimeState[];
  graveyard: CardRuntimeState[];
  fieldChicken: CardRuntimeState | null; // Tối đa 1 Gà chính
  setTraps: CardRuntimeState[]; // Tối đa 2 Traps
  currentSpace: SpaceType;
  selectedSpaces: SpaceType[]; // 2 trong 3 không gian
  hasChangedSpaceThisTurn: boolean;
  hasUsedActionThisTurn: boolean;
  turnNumber: number;
  damageReducedThisTurn: number; // Dành cho Gà Thiên Thần (G13)
  spellsUsedThisTurn: number; // Dành cho Gà Tiên (G15)
  guardianChickenUsed: boolean; // Gà Hộ Mệnh đã sử dụng chưa
}

export type GameMode = "BOT_EASY" | "BOT_HARD" | "FRIEND_SHUFFLE" | "FRIEND_LOSE" | "RANK";
export type GamePhase = "DRAW" | "MAIN" | "BATTLE" | "END";

export interface BaiGaGameState {
  gameId: string;
  mode: GameMode;
  turnNumber: number;
  activePlayerId: string;
  phase: GamePhase;
  currentSpace: SpaceType;
  players: Record<string, PlayerRuntimeState>;
  winner: string | null;
  gameOver: boolean;
  pendingAction: any | null;
  lastAction: any | null;
  eventLog: GameEvent[];
}

export interface GameEvent {
  type?: string;
  playerId?: string;
  cardId?: string;
  cardName?: string;
  targetId?: string;
  damage?: number;
  hp?: number;
  space?: SpaceType;
  message: string;
  timestamp: number;
}

// ============================================================================
// 2. CARD DATABASE (POOL = 42 CARDS)
// ============================================================================

export const BAI_GA_CARD_POOL: Record<string, CardDefinition> = {
  // --- GRASSLAND CHICKENS (6 cards) ---
  G01: {
    cardId: "G01",
    name: "Gà Con",
    type: "CHICKEN",
    space: "GRASSLAND",
    damage: 1,
    maxHp: 3,
    special: "Khi triệu hồi → rút 1 lá.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Gà con dễ thương nhưng mang trong mình sự tò mò vô tận.",
    effectText: "Khi được triệu hồi lên sân làm Gà chính: Rút ngay 1 lá bài từ bộ bài.",
    condition: "Không có điều kiện đặc biệt.",
    usageText: "Triệu hồi lên sân làm Gà chính.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  G02: {
    cardId: "G02",
    name: "Gà Trống",
    type: "CHICKEN",
    space: "GRASSLAND",
    damage: 3,
    maxHp: 7,
    special: "Khi tấn công tại Grassland → +1 Damage cho đòn đó.",
    availability: "SPACE_DEPENDENT",
    afterAction: "CONTINUE",
    description: "Gà trống dũng mãnh bảo vệ lãnh thổ của bầy đàn.",
    effectText: "Khi tấn công tại không gian Đồng Cỏ (Grassland): Nhận thêm +1 Sát thương cho đòn tấn công đó.",
    condition: "Không có điều kiện đặc biệt.",
    usageText: "Triệu hồi lên sân làm Gà chính.",
    continueAfterUse: true,
    spaceBehavior: "SPACE_DEPENDENT",
  },
  G03: {
    cardId: "G03",
    name: "Gà Cảnh Vệ",
    type: "CHICKEN",
    space: "GRASSLAND",
    damage: 1,
    maxHp: 9,
    special: "Khi là Gà chính → giảm 2 Damage nhận từ đòn tấn công.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Chú gà canh gác biên cương với lớp phòng thủ kiên cố.",
    effectText: "Khi đang là Gà chính trên sân: Giảm 2 Sát thương nhận vào từ các đòn tấn công của đối phương.",
    condition: "Không có điều kiện đặc biệt.",
    usageText: "Triệu hồi lên sân làm Gà chính.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  G04: {
    cardId: "G04",
    name: "Gà Lang Thang",
    type: "CHICKEN",
    space: "ALL",
    damage: 2,
    maxHp: 6,
    special: "Có thể hoạt động bình thường ở cả 3 Space.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Kẻ lãng khách phiêu bạt qua các chiều không gian.",
    effectText: "Có thể hoạt động và thích nghi bình thường ở cả 3 không gian mà không chịu bất cứ hình phạt nào.",
    condition: "Không có điều kiện đặc biệt.",
    usageText: "Triệu hồi lên sân làm Gà chính.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  G05: {
    cardId: "G05",
    name: "Gà Nông Dân",
    type: "CHICKEN",
    space: "GRASSLAND",
    damage: 1,
    maxHp: 8,
    special: "Nếu đang ở Grassland → đầu lượt hồi 1 HP.",
    availability: "SPACE_DEPENDENT",
    afterAction: "CONTINUE",
    description: "Chăm chỉ làm việc trên những cánh đồng xanh ngát.",
    effectText: "Nếu đang ở không gian Đồng Cỏ (Grassland): Hồi lại 1 HP vào đầu mỗi lượt của bạn.",
    condition: "Không có điều kiện đặc biệt.",
    usageText: "Triệu hồi lên sân làm Gà chính.",
    continueAfterUse: true,
    spaceBehavior: "SPACE_DEPENDENT",
  },
  G06: {
    cardId: "G06",
    name: "Gà Mẹ",
    type: "CHICKEN",
    space: "GRASSLAND",
    damage: 2,
    maxHp: 12,
    special: "Chỉ summon tại Grassland. Đầu mỗi lượt tạo 1 Gà Con vào Hand. Nếu rời Grassland → mất ability tạo Gà Con.",
    availability: "SPACE_EXCLUSIVE",
    afterAction: "END_TURN",
    boss: true,
    description: "Người mẹ vĩ đại sản sinh ra các thế hệ gà con.",
    effectText: "Chỉ có thể triệu hồi tại Đồng Cỏ. Đầu mỗi lượt, tạo 1 lá Gà Con (G01) vào tay. Nếu rời Đồng Cỏ, mất hiệu ứng này.",
    condition: "Chỉ có thể triệu hồi khi không gian hiện tại là Đồng Cỏ.",
    usageText: "Triệu hồi lên sân đấu làm Gà chính.",
    continueAfterUse: false,
    spaceBehavior: "SPACE_EXCLUSIVE",
  },

  // --- DUNGEON CHICKENS (6 cards) ---
  G07: {
    cardId: "G07",
    name: "Gà Đen",
    type: "CHICKEN",
    space: "DUNGEON",
    damage: 3,
    maxHp: 6,
    special: "Khi HP <= 3 → +2 Damage.",
    availability: "SPACE_DEPENDENT",
    afterAction: "CONTINUE",
    description: "Chú gà bí ẩn mang trong mình sức mạnh cuồng nộ.",
    effectText: "Khi HP của Gà Đen từ 3 trở xuống: Lực tấn công (Damage) được tăng thêm 2 điểm.",
    condition: "Không có điều kiện đặc biệt.",
    usageText: "Triệu hồi lên sân làm Gà chính.",
    continueAfterUse: true,
    spaceBehavior: "SPACE_DEPENDENT",
  },
  G08: {
    cardId: "G08",
    name: "Gà Chiến Binh",
    type: "CHICKEN",
    space: "DUNGEON",
    damage: 3,
    maxHp: 9,
    special: "Nhận ít hơn 2 Damage từ đòn tấn công.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Chiến binh tinh nhuệ được huấn luyện qua hàng trăm trận đấu.",
    effectText: "Giảm 2 sát thương nhận từ đòn tấn công của đối thủ.",
    condition: "Không có điều kiện đặc biệt.",
    usageText: "Triệu hồi lên sân làm Gà chính.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  G09: {
    cardId: "G09",
    name: "Gà Zombie",
    type: "CHICKEN",
    space: "DUNGEON",
    damage: 2,
    maxHp: 5,
    special: "Khi bị hạ → có 50% cơ hội hồi sinh với 2 HP.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Xác sống trỗi dậy từ cõi chết để tiếp tục chiến đấu.",
    effectText: "Khi HP về 0 và bị tiêu diệt: Có 50% cơ hội tự động hồi sinh với 2 HP.",
    condition: "Không có điều kiện đặc biệt.",
    usageText: "Triệu hồi lên sân làm Gà chính.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  G10: {
    cardId: "G10",
    name: "Gà Quỷ",
    type: "CHICKEN",
    space: "DUNGEON",
    damage: 2,
    maxHp: 7,
    special: "Đầu mỗi lượt +1 Damage. Maximum Damage: 8.",
    availability: "SPACE_DEPENDENT",
    afterAction: "CONTINUE",
    description: "Ác quỷ hầm ngục hấp thụ năng lượng bóng tối qua thời gian.",
    effectText: "Vào đầu mỗi lượt của bạn, Gà Quỷ được +1 Sát thương. Lực tấn công tối đa tăng lên là 8.",
    condition: "Không có điều kiện đặc biệt.",
    usageText: "Triệu hồi lên sân làm Gà chính.",
    continueAfterUse: true,
    spaceBehavior: "SPACE_DEPENDENT",
  },
  G11: {
    cardId: "G11",
    name: "Gà Sát Thủ",
    type: "CHICKEN",
    space: "DUNGEON",
    damage: 4,
    maxHp: 4,
    special: "Nếu Gà đối phương có <= 5 HP → +2 Damage.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Kẻ rình rập ẩn mình chờ đợi thời cơ kết liễu.",
    effectText: "Nếu Gà đối phương đang có HP từ 5 trở xuống: Lực tấn công được tăng thêm 2 điểm.",
    condition: "Không có điều kiện đặc biệt.",
    usageText: "Triệu hồi lên sân làm Gà chính.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  G12: {
    cardId: "G12",
    name: "Gà Chọi",
    type: "CHICKEN",
    space: "DUNGEON",
    damage: 6,
    maxHp: 10,
    special: "Chỉ summon tại Dungeon. Có thể attack lần 2 mỗi lượt. Sau attack lần 2 → End Turn.",
    availability: "SPACE_EXCLUSIVE",
    afterAction: "END_TURN",
    boss: true,
    description: "Nhà vô địch đấu trường sinh tử đầy hiếu chiến.",
    effectText: "Chỉ có thể triệu hồi tại Hầm Ngục. Có quyền tấn công 2 lần mỗi lượt (lượt tấn công thứ 2 sẽ kết thúc lượt đi của bạn).",
    condition: "Chỉ có thể triệu hồi khi không gian hiện tại là Hầm Ngục.",
    usageText: "Triệu hồi lên sân đấu làm Gà chính.",
    continueAfterUse: false,
    spaceBehavior: "SPACE_EXCLUSIVE",
  },

  // --- HEAVEN CHICKENS (6 cards) ---
  G13: {
    cardId: "G13",
    name: "Gà Thiên Thần",
    type: "CHICKEN",
    space: "HEAVEN",
    damage: 2,
    maxHp: 8,
    special: "Giảm 2 Damage nhận vào mỗi lượt.",
    availability: "SPACE_DEPENDENT",
    afterAction: "CONTINUE",
    description: "Thần sứ mang ánh sáng bảo hộ đến chiến trường.",
    effectText: "Mỗi lượt đấu, giảm tối đa 2 sát thương đầu tiên nhận vào.",
    condition: "Không có điều kiện đặc biệt.",
    usageText: "Triệu hồi lên sân làm Gà chính.",
    continueAfterUse: true,
    spaceBehavior: "SPACE_DEPENDENT",
  },
  G14: {
    cardId: "G14",
    name: "Gà Ánh Sáng",
    type: "CHICKEN",
    space: "HEAVEN",
    damage: 2,
    maxHp: 6,
    special: "Khi summon → hồi 3 HP cho Player.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Sinh linh thuần khiết mang phước lành chữa lành.",
    effectText: "Khi được triệu hồi lên sân: Hồi lại 3 HP trực tiếp cho người chơi.",
    condition: "Không có điều kiện đặc biệt.",
    usageText: "Triệu hồi lên sân làm Gà chính.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  G15: {
    cardId: "G15",
    name: "Gà Tiên",
    type: "CHICKEN",
    space: "HEAVEN",
    damage: 1,
    maxHp: 5,
    special: "Mỗi lượt, lần đầu dùng Spell → rút 1 lá.",
    availability: "SPACE_DEPENDENT",
    afterAction: "CONTINUE",
    description: "Nàng tiên rừng xanh ban tặng tri thức ma thuật.",
    effectText: "Mỗi lượt, lần đầu tiên bạn sử dụng bài Phép (Spell): Rút ngay 1 lá bài từ bộ bài.",
    condition: "Không có điều kiện đặc biệt.",
    usageText: "Triệu hồi lên sân làm Gà chính.",
    continueAfterUse: true,
    spaceBehavior: "SPACE_DEPENDENT",
  },
  G16: {
    cardId: "G16",
    name: "Gà Hộ Mệnh",
    type: "CHICKEN",
    space: "HEAVEN",
    damage: 2,
    maxHp: 7,
    special: "1 lần mỗi trận → chặn hoàn toàn 1 đòn.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Lá chắn hộ mệnh cuối cùng bảo vệ người chơi.",
    effectText: "Một lần duy nhất mỗi trận đấu: Chặn hoàn toàn 1 đòn tấn công sát thương từ đối thủ.",
    condition: "Không có điều kiện đặc biệt.",
    usageText: "Triệu hồi lên sân làm Gà chính.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  G17: {
    cardId: "G17",
    name: "Gà Thần",
    type: "CHICKEN",
    space: "HEAVEN",
    damage: 4,
    maxHp: 9,
    special: "Khi bị hạ → Player hồi 3 HP.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Vị thần linh thiêng bảo hộ bộ tộc gà.",
    effectText: "Khi bị tiêu diệt và gửi vào Mộ bài: Người chơi được hồi lại ngay 3 HP.",
    condition: "Không có điều kiện đặc biệt.",
    usageText: "Triệu hồi lên sân làm Gà chính.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  G18: {
    cardId: "G18",
    name: "Phượng Hoàng",
    type: "CHICKEN",
    space: "HEAVEN",
    damage: 6,
    maxHp: 10,
    special: "Chỉ summon tại Heaven. Khi bị hạ → sau 1 lượt hồi sinh với 5 HP.",
    availability: "SPACE_EXCLUSIVE",
    afterAction: "END_TURN",
    boss: true,
    description: "Thần thú bất tử tái sinh từ đống tro tàn rực cháy.",
    effectText: "Chỉ có thể triệu hồi tại Thiên Đường. Khi bị tiêu diệt: Tự động hồi sinh với 5 HP sau 1 lượt đấu.",
    condition: "Chỉ có thể triệu hồi khi không gian hiện tại là Thiên Đường.",
    usageText: "Triệu hồi lên sân đấu làm Gà chính.",
    continueAfterUse: false,
    spaceBehavior: "SPACE_EXCLUSIVE",
  },

  // --- SPELLS (10 cards) ---
  S01: {
    cardId: "S01",
    name: "Thức Ăn",
    type: "SPELL",
    space: "ALL",
    damage: 0,
    maxHp: 0,
    special: "Hồi 5 HP cho Player. Mỗi card chỉ dùng 1 lần.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Bữa ăn dinh dưỡng giúp củng cố thể trạng.",
    effectText: "Hồi lại ngay 5 HP cho người chơi. Mỗi thẻ chỉ có thể sử dụng 1 lần.",
    condition: "Sử dụng trong lượt của bạn.",
    usageText: "Kích hoạt từ tay để hồi HP.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  S02: {
    cardId: "S02",
    name: "Gọi Đàn",
    type: "SPELL",
    space: "ALL",
    damage: 0,
    maxHp: 0,
    special: "Rút 2 lá. Không được sử dụng nếu Hand đã đầy.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Tiếng gáy triệu tập đồng đội từ khắp nơi.",
    effectText: "Rút thêm 2 lá bài từ bộ bài. Không thể sử dụng nếu bài trên tay đã đầy (5 lá).",
    condition: "Bài trên tay phải ít hơn 5 lá.",
    usageText: "Kích hoạt từ tay để rút thêm bài.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  S03: {
    cardId: "S03",
    name: "Thay Gà",
    type: "SPELL",
    space: "ALL",
    damage: 0,
    maxHp: 0,
    special: "Đưa Gà hiện tại về Hand. Có thể summon Gà khác nếu đủ điều kiện. Giữ lại 1 Weapon/Equipment, còn lại hủy.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Chiến thuật rút lui an toàn để bảo toàn lực lượng.",
    effectText: "Đưa Gà chính trên sân trở về tay. Bạn được chọn giữ lại duy nhất 1 trang bị/vũ khí, các trang bị khác sẽ bị hủy.",
    condition: "Phải có Gà chính trên sân.",
    usageText: "Kích hoạt từ tay để đổi Gà.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  S04: {
    cardId: "S04",
    name: "Tiến Hóa",
    type: "SPELL",
    space: "ALL",
    damage: 0,
    maxHp: 0,
    special: "Gà +3 Damage cho đòn đánh tiếp theo trong lượt. Giới hạn 1 lần/lượt.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Đột phá giới hạn sức mạnh tiềm ẩn của Gà.",
    effectText: "Gà chính nhận thêm +3 Damage cho đòn tấn công tiếp theo trong lượt này. Giới hạn sử dụng 1 lần mỗi lượt.",
    condition: "Phải có Gà chính trên sân.",
    usageText: "Kích hoạt để tăng công tạm thời.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  S05: {
    cardId: "S05",
    name: "Hồi Sức",
    type: "SPELL",
    space: "ALL",
    damage: 0,
    maxHp: 0,
    special: "Gà hồi 4 HP (không vượt quá Max HP).",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Phép thuật trị thương phục hồi sinh lực.",
    effectText: "Hồi 4 HP cho Gà chính trên sân (không vượt quá lượng HP tối đa của Gà).",
    condition: "Phải có Gà chính trên sân và Gà bị mất HP.",
    usageText: "Kích hoạt từ tay để chữa trị cho Gà chính.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  S06: {
    cardId: "S06",
    name: "Cổng Không Gian",
    type: "SPELL",
    space: "ALL",
    damage: 0,
    maxHp: 0,
    special: "Chọn 1 Space hợp lệ khác. Mỗi lượt chỉ đổi Space 1 lần.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Mở lối đi xuyên qua các thế giới song song.",
    effectText: "Thay đổi không gian trận đấu sang 1 không gian khác trong bộ của bạn. Giới hạn đổi 1 lần mỗi lượt.",
    condition: "Sử dụng trong lượt của bạn, giới hạn 1 lần/lượt.",
    usageText: "Kích hoạt để chuyển dịch không gian chiến trường.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  S07: {
    cardId: "S07",
    name: "Cuồng Chiến",
    type: "SPELL",
    space: "ALL",
    damage: 0,
    maxHp: 0,
    special: "Gà +4 Damage cho đòn tiếp theo. Sau khi đánh, Gà tự nhận 2 Damage. Sau dùng kết thúc lượt.",
    availability: "ADAPTIVE",
    afterAction: "END_TURN",
    description: "Trạng thái điên cuồng hy sinh phòng thủ để bộc phá sức mạnh.",
    effectText: "Gà chính được +4 Damage cho đòn đánh tiếp theo. Sau khi đánh, Gà tự nhận 2 sát thương phản chấn. Kết thúc lượt đi ngay sau khi dùng.",
    condition: "Phải có Gà chính trên sân.",
    usageText: "Kích hoạt để tung đòn quyết định cuối lượt.",
    continueAfterUse: false,
    spaceBehavior: "NORMAL",
  },
  S08: {
    cardId: "S08",
    name: "Hồi Sinh",
    type: "SPELL",
    space: "ALL",
    damage: 0,
    maxHp: 0,
    special: "Đưa 1 Chicken từ Graveyard về Hand (không được chọn Boss).",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Đánh thức linh hồn gà chiến từ cõi âm ty.",
    effectText: "Đưa 1 quân Gà từ Mộ bài (Graveyard) trở về tay của bạn (Không được phép chọn các Gà Boss như Gà Mẹ, Gà Chọi, Phượng Hoàng).",
    condition: "Phải có ít nhất 1 Gà (không phải Boss) trong Mộ bài.",
    usageText: "Kích hoạt để tái triệu hồi Gà đã chết.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  S09: {
    cardId: "S09",
    name: "Tập Trung",
    type: "SPELL",
    space: "ALL",
    damage: 0,
    maxHp: 0,
    special: "Đòn đánh tiếp theo không thể bị giảm Damage.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Nhắm chuẩn điểm yếu đối thủ, loại bỏ mọi sự cản trở.",
    effectText: "Đòn đánh tiếp theo của Gà chính sẽ bỏ qua hoàn toàn các hiệu ứng giảm sát thương của mục tiêu.",
    condition: "Phải có Gà chính trên sân.",
    usageText: "Kích hoạt để xuyên phá lớp giáp đối thủ.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  S10: {
    cardId: "S10",
    name: "Phép Màu",
    type: "SPELL",
    space: "ALL",
    damage: 0,
    maxHp: 0,
    special: "Xóa 1 negative effect trên Gà hoặc Player. Không xóa Space effect.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Ánh sáng thanh tẩy mọi lời nguyền bất lợi.",
    effectText: "Xóa bỏ 1 hiệu ứng bất lợi (Độc, giảm công...) trên Gà hoặc Người chơi. Không ảnh hưởng đến thuộc tính Không gian.",
    condition: "Có hiệu ứng bất lợi đang tồn tại.",
    usageText: "Kích hoạt để giải trừ bất lợi.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },

  // --- WEAPONS (5 cards) ---
  W01: {
    cardId: "W01",
    name: "Mỏ Thép",
    type: "WEAPON",
    space: "ALL",
    damage: 2,
    maxHp: 0,
    special: "Gà +2 Damage khi attack.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Chiếc mỏ bọc thép nhọn hoắt gây vết thương sâu.",
    effectText: "Trang bị cho Gà chính: Tăng vĩnh viễn +2 Sát thương cho Gà.",
    condition: "Phải có Gà chính trên sân.",
    usageText: "Gắn vào Gà chính làm Vũ khí.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  W02: {
    cardId: "W02",
    name: "Móng Vuốt",
    type: "WEAPON",
    space: "ALL",
    damage: 0,
    maxHp: 0,
    special: "If Defender <=5 HP → +2 Damage.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Bộ vuốt sắc bén xé toạc lớp phòng ngự của mục tiêu yếu máu.",
    effectText: "Trang bị cho Gà chính: Nếu Gà đối thủ có dưới 5 HP, đòn tấn công của bạn được cộng thêm 2 Damage.",
    condition: "Phải có Gà chính trên sân.",
    usageText: "Gắn vào Gà chính làm Vũ khí.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  W03: {
    cardId: "W03",
    name: "Kiếm Gà",
    type: "WEAPON",
    space: "ALL",
    damage: 0,
    maxHp: 0,
    special: "Bỏ qua tối đa 2 Damage reduction của mục tiêu.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Thanh kiếm nhỏ nhưng sắc xảo bỏ qua phòng thủ.",
    effectText: "Trang bị cho Gà chính: Bỏ qua tối đa 2 điểm kháng sát thương (Armor) của đối thủ.",
    condition: "Phải có Gà chính trên sân.",
    usageText: "Gắn vào Gà chính làm Vũ khí.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  W04: {
    cardId: "W04",
    name: "Bom Trứng",
    type: "WEAPON",
    space: "ALL",
    damage: 0,
    maxHp: 0,
    special: "Khi attack Gà → gây thêm 1 Damage cho Player đối phương.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Mìn trứng phát nổ lan sát thương trực tiếp lên người chơi.",
    effectText: "Trang bị cho Gà chính: Khi tấn công Gà đối thủ, gây thêm 1 sát thương lan trực tiếp vào HP của người chơi đối phương.",
    condition: "Phải có Gà chính trên sân.",
    usageText: "Gắn vào Gà chính làm Vũ khí.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  W05: {
    cardId: "W05",
    name: "Súng Bắp",
    type: "WEAPON",
    space: "ALL",
    damage: 0,
    maxHp: 0,
    special: "Gà có thể attack trực tiếp Player dù đối phương còn Gà. Đòn đánh trực tiếp không bị Defender phản công.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Khẩu súng bắn ngô cho phép đột kích tầm xa.",
    effectText: "Trang bị cho Gà chính: Có thể tấn công trực tiếp vào HP đối phương dù họ đang có Gà trên sân. Đòn đánh trực tiếp này không bị phản công.",
    condition: "Phải có Gà chính trên sân.",
    usageText: "Gắn vào Gà chính làm Vũ khí.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },

  // --- EQUIPMENT (5 cards) ---
  E01: {
    cardId: "E01",
    name: "Mũ Sắt",
    type: "EQUIPMENT",
    space: "ALL",
    damage: 0,
    maxHp: 2,
    special: "+2 Max HP và +2 HP hiện tại.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Chiếc mũ bảo hộ chắc chắn làm từ sắt đặc.",
    effectText: "Trang bị cho Gà chính: Tăng +2 Max HP và hồi ngay 2 HP hiện tại.",
    condition: "Phải có Gà chính trên sân.",
    usageText: "Gắn vào Gà chính làm Trang bị.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  E02: {
    cardId: "E02",
    name: "Áo Giáp",
    type: "EQUIPMENT",
    space: "ALL",
    damage: 0,
    maxHp: 0,
    special: "Giảm 2 Damage nhận từ mỗi attack.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Bộ giáp bảo vệ lông gà giảm chấn thương nghiêm trọng.",
    effectText: "Trang bị cho Gà chính: Giảm 2 Sát thương nhận vào từ tất cả các đòn tấn công của đối thủ.",
    condition: "Phải có Gà chính trên sân.",
    usageText: "Gắn vào Gà chính làm Trang bị.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  E03: {
    cardId: "E03",
    name: "Giày Sắt",
    type: "EQUIPMENT",
    space: "ALL",
    damage: 0,
    maxHp: 0,
    special: "Không mất Space-dependent effect khi đổi Space.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Đôi ủng sắt giúp Gà đứng vững trước chấn động không gian.",
    effectText: "Trang bị cho Gà chính: Giúp các hiệu ứng phụ thuộc Không gian của Gà tiếp tục hoạt động kể cả khi đổi sang Không gian khác.",
    condition: "Phải có Gà chính trên sân.",
    usageText: "Gắn vào Gà chính làm Trang bị.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  E04: {
    cardId: "E04",
    name: "Cánh Máy",
    type: "EQUIPMENT",
    space: "ALL",
    damage: 0,
    maxHp: 0,
    special: "Gà có thể attack ngay trong lượt được summon.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Đôi cánh phản lực cơ khí giúp Gà phản ứng thần tốc.",
    effectText: "Trang bị cho Gà chính: Cho phép Gà có thể phát động tấn công ngay trong lượt vừa được triệu hồi.",
    condition: "Phải có Gà chính trên sân.",
    usageText: "Gắn vào Gà chính làm Trang bị.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  E05: {
    cardId: "E05",
    name: "Vương Miện Gà",
    type: "EQUIPMENT",
    space: "ALL",
    damage: 0,
    maxHp: 0,
    special: "Khi Gà có <=3 HP → giảm 2 Damage nhận vào.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Biểu tượng hoàng gia hộ mệnh lúc lâm nguy.",
    effectText: "Trang bị cho Gà chính: Khi HP của Gà giảm từ 3 trở xuống, giảm 2 sát thương nhận vào từ mọi đòn tấn công.",
    condition: "Phải có Gà chính trên sân.",
    usageText: "Gắn vào Gà chính làm Trang bị.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },

  // --- TRAPS (4 cards) ---
  T01: {
    cardId: "T01",
    name: "Vỏ Trứng",
    type: "TRAP",
    space: "ALL",
    damage: 0,
    maxHp: 0,
    special: "Trigger khi Gà bị attack. Giảm 4 Damage của attack đó.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Mảnh vỏ bảo vệ tự động vỡ ra che chắn cho Gà.",
    effectText: "Úp trên sân: Kích hoạt khi Gà chính bị tấn công. Giảm 4 sát thương của đòn tấn công đó.",
    condition: "Úp trước trên sân, tự kích hoạt khi Gà chính bị tấn công.",
    usageText: "Úp bẫy xuống sân từ tay.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  T02: {
    cardId: "T02",
    name: "Mổ Phản Công",
    type: "TRAP",
    space: "ALL",
    damage: 0,
    maxHp: 0,
    special: "Trigger khi Gà bị attack. Gây 3 Damage lên Attacker.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Đòn phản công bất ngờ đâm sâu vào kẽ hở của kẻ địch.",
    effectText: "Úp trên sân: Kích hoạt khi Gà chính bị tấn công. Gây 3 sát thương ngược lại lên Attacker trước khi Attacker ra đòn.",
    condition: "Úp trước trên sân, tự kích hoạt khi Gà chính bị tấn công.",
    usageText: "Úp bẫy xuống sân từ tay.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  T03: {
    cardId: "T03",
    name: "Ổ Gà",
    type: "TRAP",
    space: "ALL",
    damage: 0,
    maxHp: 0,
    special: "Trigger khi đối phương đổi Space. Hủy việc đổi Space.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Chiếc ổ gà ngáng chân làm nhiễu loạn luồng dịch chuyển không gian.",
    effectText: "Úp trên sân: Kích hoạt khi đối phương sử dụng Cổng Không Gian. Hủy bỏ hoàn toàn việc đổi Không gian của đối thủ.",
    condition: "Úp trước trên sân, tự kích hoạt khi đối thủ dùng phép đổi Không gian.",
    usageText: "Úp bẫy xuống sân từ tay.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
  T04: {
    cardId: "T04",
    name: "Gà Giả Chết",
    type: "TRAP",
    space: "ALL",
    damage: 0,
    maxHp: 0,
    special: "Trigger khi Gà sắp bị hạ. Gà giữ lại 1 HP.",
    availability: "ADAPTIVE",
    afterAction: "CONTINUE",
    description: "Kỹ năng diễn xuất đỉnh cao lừa dối tử thần.",
    effectText: "Úp trên sân: Kích hoạt khi Gà chính sắp bị tiêu diệt (HP về 0). Hủy đòn sát thương chí tử và giữ Gà chính lại ở 1 HP.",
    condition: "Úp trước trên sân, tự kích hoạt khi Gà chính nhận sát thương chí tử.",
    usageText: "Úp bẫy xuống sân từ tay.",
    continueAfterUse: true,
    spaceBehavior: "NORMAL",
  },
};

// Helper để tạo Instance Card ngẫu nhiên với ID duy nhất
export function createRuntimeCard(cardId: string, ownerId: string): CardRuntimeState {
  const def = BAI_GA_CARD_POOL[cardId];
  if (!def) {
    throw new Error(`Không tìm thấy thẻ bài: ${cardId}`);
  }
  return {
    instanceId: Math.random().toString(36).substring(2, 9) + "_" + Date.now(),
    cardId,
    ownerId,
    zone: "DECK",
    currentDamage: def.damage,
    currentHp: def.maxHp,
    maxHp: def.maxHp,
    attackCountThisTurn: 0,
    hasAttackedThisTurn: false,
    weapon: null,
    equipment: [],
    temporaryDamageBonus: 0,
    temporaryDamageReduction: 0,
    activeEffects: [],
    disabledEffects: [],
    summonTurn: 0,
    lastAttackTurn: 0,
    demonBonus: cardId === "G10" ? 0 : undefined,
  };
}

// ============================================================================
// 3. ENGINE SETUP & INITIALIZATION
// ============================================================================

// Tạo bộ bài 30 lá hợp lệ dựa trên 2 Space được chọn
export function generateDeck(selectedSpaces: SpaceType[], ownerId: string): CardRuntimeState[] {
  // Tìm tất cả các quân Gà và bài tương thích với 2 không gian được chọn
  const validCardIds: string[] = [];

  // Mặc định cho phép tất cả Spells, Weapons, Equipments, Traps thuộc không gian "ALL"
  Object.keys(BAI_GA_CARD_POOL).forEach((id) => {
    const card = BAI_GA_CARD_POOL[id];
    if (card.space === "ALL") {
      validCardIds.push(id);
    } else if (selectedSpaces.includes(card.space)) {
      validCardIds.push(id);
    }
  });

  const deckIds: string[] = [];

  // 1. Phân bổ Gà từ 2 Không gian được chọn (6 mỗi không gian) -> 12 lá
  selectedSpaces.forEach((space) => {
    const chickenInSpace = Object.keys(BAI_GA_CARD_POOL).filter(
      (id) => BAI_GA_CARD_POOL[id].type === "CHICKEN" && BAI_GA_CARD_POOL[id].space === space
    );
    // Thêm mỗi con Gà 1 lá
    chickenInSpace.forEach((id) => deckIds.push(id));
  });

  // Thêm Gà Lang Thang (G04) vì thuộc ALL
  deckIds.push("G04");
  deckIds.push("G04"); // 2 lá Gà Lang Thang

  // 2. Thêm các lá bài phép liên quan đến Cổng Không Gian của 2 không gian chọn
  // S06 (Cổng Không Gian) đại diện cho Cổng Không Gian của Space được chọn
  deckIds.push("S06");
  deckIds.push("S06");

  // 3. Thêm các lá bài khác để đủ 30 lá (Spells, Weapons, Equipments, Traps)
  const genericCards = ["S01", "S02", "S03", "S04", "S05", "S07", "S08", "S09", "S10", "W01", "W02", "W03", "W04", "W05", "E01", "E02", "E03", "E04", "E05", "T01", "T02", "T03", "T04"];
  
  // Xáo trộn genericCards trước khi lấy để đảm bảo tính ngẫu nhiên
  const shuffledGenerics = [...genericCards];
  for (let i = shuffledGenerics.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffledGenerics[i], shuffledGenerics[j]] = [shuffledGenerics[j], shuffledGenerics[i]];
  }

  let index = 0;
  while (deckIds.length < 30) {
    const randomCard = shuffledGenerics[index % shuffledGenerics.length];
    deckIds.push(randomCard);
    index++;
  }

  // Shuffle Deck
  const deckList = deckIds.map((id) => createRuntimeCard(id, ownerId));
  for (let i = deckList.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deckList[i], deckList[j]] = [deckList[j], deckList[i]];
  }

  return deckList;
}

export function initGameState(
  mode: GameMode,
  p1Spaces: SpaceType[] = ["GRASSLAND", "DUNGEON"],
  p2Spaces: SpaceType[] = ["DUNGEON", "HEAVEN"]
): BaiGaGameState {
  const p1Id = "player1";
  const p2Id = "player2";

  const p1Deck = generateDeck(p1Spaces, p1Id);
  const p2Deck = generateDeck(p2Spaces, p2Id);

  const p1Hand = p1Deck.splice(0, 5).map((c) => ({ ...c, zone: "HAND" as ZoneType }));
  const p2Hand = p2Deck.splice(0, 5).map((c) => ({ ...c, zone: "HAND" as ZoneType }));

  // Không gian xuất phát mặc định là GRASSLAND (Đồng Cỏ)
  const initialSpace: SpaceType = "GRASSLAND";

  const state: BaiGaGameState = {
    gameId: Math.random().toString(36).substring(2, 9),
    mode,
    turnNumber: 1,
    activePlayerId: p1Id,
    phase: "MAIN",
    currentSpace: initialSpace,
    players: {
      [p1Id]: {
        playerId: p1Id,
        hp: 20,
        maxHp: 20,
        deck: p1Deck,
        hand: p1Hand,
        graveyard: [],
        fieldChicken: null,
        setTraps: [],
        currentSpace: initialSpace,
        selectedSpaces: p1Spaces,
        hasChangedSpaceThisTurn: false,
        hasUsedActionThisTurn: false,
        turnNumber: 1,
        damageReducedThisTurn: 0,
        spellsUsedThisTurn: 0,
        guardianChickenUsed: false,
      },
      [p2Id]: {
        playerId: p2Id,
        hp: 20,
        maxHp: 20,
        deck: p2Deck,
        hand: p2Hand,
        graveyard: [],
        fieldChicken: null,
        setTraps: [],
        currentSpace: initialSpace,
        selectedSpaces: p2Spaces,
        hasChangedSpaceThisTurn: false,
        hasUsedActionThisTurn: false,
        turnNumber: 1,
        damageReducedThisTurn: 0,
        spellsUsedThisTurn: 0,
        guardianChickenUsed: false,
      },
    },
    winner: null,
    gameOver: false,
    pendingAction: null,
    lastAction: null,
    eventLog: [
      {
        message: "Trận đấu Gà Chiến bắt đầu! Lượt của Player 1.",
        timestamp: Date.now(),
      },
    ],
  };

  return state;
}

// ============================================================================
// 4. STAT CALCULATORS & SPECIFIC ABILITIES
// ============================================================================

// Lấy thông tin thuộc tính Gà (Damage hiện tại)
export function getChickenDamage(chicken: CardRuntimeState, currentSpace: SpaceType, opponentChicken?: CardRuntimeState | null): number {
  const def = BAI_GA_CARD_POOL[chicken.cardId];
  let damage = def.damage + chicken.temporaryDamageBonus;

  // Kiểm tra vũ khí W01 (Mỏ Thép): +2 Damage
  if (chicken.weapon?.cardId === "W01") {
    damage += 2;
  }

  // Kiểm tra vũ khí W02 (Móng Vuốt)
  if (chicken.weapon?.cardId === "W02" && opponentChicken && opponentChicken.currentHp <= 5) {
    damage += 2;
  }

  // Hiệu ứng riêng: G02 Gà Trống: +1 Damage khi tấn công ở Grassland
  const hasG02Effect = chicken.cardId === "G02" && (currentSpace === "GRASSLAND" || chicken.equipment.some((e) => e.cardId === "E03"));
  if (hasG02Effect) {
    damage += 1;
  }

  // Hiệu ứng riêng: G07 Gà Đen: +2 Damage khi HP <= 3 ở Dungeon
  const hasG07Effect = chicken.cardId === "G07" && chicken.currentHp <= 3 && (currentSpace === "DUNGEON" || chicken.equipment.some((e) => e.cardId === "E03"));
  if (hasG07Effect) {
    damage += 2;
  }

  // Hiệu ứng riêng: G10 Gà Quỷ: +demonBonus Damage
  const hasG10Effect = chicken.cardId === "G10" && (currentSpace === "DUNGEON" || chicken.equipment.some((e) => e.cardId === "E03"));
  if (hasG10Effect && chicken.demonBonus) {
    damage += chicken.demonBonus;
  }

  // Hiệu ứng riêng: G11 Gà Sát Thủ: +2 Damage nếu Gà đối phương có <= 5 HP (Adaptive)
  if (chicken.cardId === "G11" && opponentChicken && opponentChicken.currentHp <= 5) {
    damage += 2;
  }

  return Math.max(0, damage);
}

// Lấy thông tin lượng giảm trừ sát thương của Gà nhận vào
export function getDamageReduction(chicken: CardRuntimeState, currentSpace: SpaceType, isTargetFocusApplied: boolean = false): number {
  if (isTargetFocusApplied) return 0; // Spell S09 (Tập Trung) bỏ qua mọi giảm damage

  let reduction = 0;

  // Trang bị E02 (Áo Giáp): giảm 2 Damage nhận từ mỗi attack
  if (chicken.equipment.some((e) => e.cardId === "E02")) {
    reduction += 2;
  }

  // Trang bị E05 (Vương Miện Gà): khi HP <= 3 giảm 2 Damage
  if (chicken.equipment.some((e) => e.cardId === "E05") && chicken.currentHp <= 3) {
    reduction += 2;
  }

  // Hiệu ứng riêng: G03 Gà Cảnh Vệ: giảm 2 Damage nhận từ đòn tấn công (Adaptive)
  if (chicken.cardId === "G03") {
    reduction += 2;
  }

  // Hiệu ứng riêng: G08 Gà Chiến Binh: giảm 2 Damage (Adaptive)
  if (chicken.cardId === "G08") {
    reduction += 2;
  }

  return reduction;
}

export interface EffectiveStats {
  damage: number;
  maxHp: number;
  currentHp: number;
  reduction: number;
  canSummon: boolean;
  spaceBehavior: "NORMAL" | "SPACE_DEPENDENT" | "SPACE_EXCLUSIVE";
  details: string[];
}

export function getEffectiveStats(card: CardRuntimeState, state: BaiGaGameState, opponentCard: CardRuntimeState | null = null): EffectiveStats {
  const def = BAI_GA_CARD_POOL[card.cardId];
  const space = state.currentSpace;
  
  let spaceBehavior: "NORMAL" | "SPACE_DEPENDENT" | "SPACE_EXCLUSIVE" = "NORMAL";
  if (def.availability === "SPACE_DEPENDENT") spaceBehavior = "SPACE_DEPENDENT";
  else if (def.availability === "SPACE_EXCLUSIVE") spaceBehavior = "SPACE_EXCLUSIVE";

  let canSummon = true;
  if (def.availability === "SPACE_EXCLUSIVE" && def.space !== space) {
    canSummon = false;
  }

  const damage = getChickenDamage(card, space, opponentCard);
  const maxHp = card.maxHp;
  const currentHp = card.currentHp;
  const reduction = getDamageReduction(card, space);

  const details: string[] = [];
  details.push(`Sát thương gốc: ${def.damage}`);

  if (card.temporaryDamageBonus > 0) {
    details.push(`+ Phép kích hoạt: +${card.temporaryDamageBonus}`);
  }

  if (card.weapon?.cardId === "W01") {
    details.push(`+ Vũ khí [Mỏ Thép]: +2`);
  }
  if (card.weapon?.cardId === "W02" && opponentCard && opponentCard.currentHp <= 5) {
    details.push(`+ Vũ khí [Móng Vuốt] (Địch <= 5 HP): +2`);
  }

  const hasShoes = card.equipment.some((e) => e.cardId === "E03");
  const isSpaceMatch = def.space === space || hasShoes;

  if (isSpaceMatch) {
    if (space === "GRASSLAND" && card.cardId === "G02") {
      details.push(`+ Đồng Cỏ Bonus [Gà Trống]: +1`);
    }
    if (space === "DUNGEON" && card.cardId === "G07" && card.currentHp <= 3) {
      details.push(`+ Hầm Ngục Bonus [Gà Đen]: +2`);
    }
    if (space === "DUNGEON" && card.cardId === "G10" && card.demonBonus) {
      details.push(`+ Hầm Ngục Bonus [Gà Quỷ]: +${card.demonBonus}`);
    }
  }

  if (card.cardId === "G11" && opponentCard && opponentCard.currentHp <= 5) {
    details.push(`+ Hiệu ứng Sát Thủ (Địch <= 5 HP): +2`);
  }

  return {
    damage,
    maxHp,
    currentHp,
    reduction,
    canSummon,
    spaceBehavior,
    details
  };
}

// ============================================================================
// 5. ENGINE ACTION HANDLERS
// ============================================================================

export function drawCard(state: BaiGaGameState, playerId: string): { state: BaiGaGameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  const player = state.players[playerId];

  if (player.deck.length === 0) {
    // Deck out check
    const isRank = state.mode === "RANK";
    const isHard = state.mode === "BOT_HARD";

    if (isRank || isHard) {
      // Thua ngay lập tức
      state.winner = playerId === "player1" ? "player2" : "player1";
      state.gameOver = true;
      events.push({
        playerId,
        message: `${playerId === "player1" ? "Player 1" : "Player 2"} đã hết bài trong Deck! Xử thua theo luật đấu Rank/Hard.`,
        timestamp: Date.now(),
      });
    } else {
      // Shuffle graveyard vào Deck
      if (player.graveyard.length > 0) {
        player.deck = player.graveyard.map((c) => ({
          ...c,
          zone: "DECK",
          currentHp: BAI_GA_CARD_POOL[c.cardId].maxHp,
          currentDamage: BAI_GA_CARD_POOL[c.cardId].damage,
        }));
        player.graveyard = [];

        // Shuffle
        for (let i = player.deck.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [player.deck[i], player.deck[j]] = [player.deck[j], player.deck[i]];
        }

        events.push({
          playerId,
          message: `${playerId === "player1" ? "Player 1" : "Player 2"} đã xới lại Mộ bài (Graveyard) thành Deck mới do hết bài.`,
          timestamp: Date.now(),
        });

        // Rút bài bình thường
        const drawn = player.deck.shift()!;
        drawn.zone = "HAND";
        player.hand.push(drawn);
        events.push({
          playerId,
          cardId: drawn.cardId,
          cardName: BAI_GA_CARD_POOL[drawn.cardId].name,
          message: `${playerId === "player1" ? "Player 1" : "Player 2"} rút 1 lá bài: ${BAI_GA_CARD_POOL[drawn.cardId].name}.`,
          timestamp: Date.now(),
        });
      } else {
        // Graveyard cũng rỗng -> xử thua
        state.winner = playerId === "player1" ? "player2" : "player1";
        state.gameOver = true;
        events.push({
          playerId,
          message: `${playerId === "player1" ? "Player 1" : "Player 2"} hết bài và không còn bài ở Mộ! Trận đấu kết thúc.`,
          timestamp: Date.now(),
        });
      }
    }
    return { state, events };
  }

  const drawn = player.deck.shift()!;
  drawn.zone = "HAND";
  player.hand.push(drawn);

  events.push({
    playerId,
    cardId: drawn.cardId,
    cardName: BAI_GA_CARD_POOL[drawn.cardId].name,
    message: `${playerId === "player1" ? "Player 1" : "Player 2"} rút 1 lá: ${BAI_GA_CARD_POOL[drawn.cardId].name}.`,
    timestamp: Date.now(),
  });

  return { state, events };
}

export function summonChicken(state: BaiGaGameState, playerId: string, instanceId: string): { state: BaiGaGameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  const player = state.players[playerId];
  const cardIndex = player.hand.findIndex((c) => c.instanceId === instanceId);

  if (cardIndex === -1) return { state, events };
  const card = player.hand[cardIndex];
  const def = BAI_GA_CARD_POOL[card.cardId];

  // 1. Kiểm tra giới hạn 1 Gà trên sân
  if (player.fieldChicken !== null) {
    events.push({
      playerId,
      message: "Không thể triệu hồi Gà mới khi đã có Gà chính trên sân! Hãy dùng phép Thay Gà.",
      timestamp: Date.now(),
    });
    return { state, events };
  }

  // 2. Kiểm tra luật Độc quyền Không Gian (Space Exclusive)
  const isExclusiveMismatch = def.availability === "SPACE_EXCLUSIVE" && def.space !== state.currentSpace;
  if (isExclusiveMismatch) {
    events.push({
      playerId,
      message: `Không thể triệu hồi ${def.name} vì Gà này độc quyền ở không gian ${def.space} (hiện tại là ${state.currentSpace}).`,
      timestamp: Date.now(),
    });
    return { state, events };
  }

  // 3. Triệu hồi
  player.hand.splice(cardIndex, 1);
  card.zone = "FIELD";
  card.summonTurn = state.turnNumber;
  player.fieldChicken = card;

  events.push({
    playerId,
    cardId: card.cardId,
    cardName: def.name,
    message: `${playerId === "player1" ? "Player 1" : "Player 2"} triệu hồi Gà chính: ${def.name}!`,
    timestamp: Date.now(),
  });

  // 4. Kích hoạt hiệu ứng triệu hồi cụ thể
  // G01 — Gà Con: Rút 1 lá
  if (card.cardId === "G01") {
    const drawRes = drawCard(state, playerId);
    events.push(...drawRes.events);
  }

  // G14 — Gà Ánh Sáng: hồi 3 HP cho Player
  if (card.cardId === "G14") {
    player.hp = Math.min(player.maxHp, player.hp + 3);
    events.push({
      playerId,
      hp: player.hp,
      message: `Hiệu ứng Gà Ánh Sáng: ${playerId === "player1" ? "Player 1" : "Player 2"} hồi 3 HP. HP hiện tại: ${player.hp}.`,
      timestamp: Date.now(),
    });
  }

  // 5. Kiểm tra kết thúc lượt (🔴/🟢)
  if (def.afterAction === "END_TURN") {
    const turnRes = endTurn(state);
    events.push(...turnRes.events);
  }

  return { state, events };
}

export function playSpell(
  state: BaiGaGameState,
  playerId: string,
  instanceId: string,
  targetSpace?: SpaceType,
  keepItemInstanceId?: string
): { state: BaiGaGameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  const player = state.players[playerId];
  const opponentId = playerId === "player1" ? "player2" : "player1";
  const opponent = state.players[opponentId];

  const cardIndex = player.hand.findIndex((c) => c.instanceId === instanceId);
  if (cardIndex === -1) return { state, events };

  const spellCard = player.hand[cardIndex];
  const def = BAI_GA_CARD_POOL[spellCard.cardId];

  // Gà Tiên (G15) - Mỗi lượt, lần đầu dùng Spell -> rút 1 lá (nếu ở đúng Heaven)
  if (player.fieldChicken && player.fieldChicken.cardId === "G15" && (state.currentSpace === "HEAVEN" || player.fieldChicken.equipment.some(e => e.cardId === "E03"))) {
    if (player.spellsUsedThisTurn === 0) {
      const drawRes = drawCard(state, playerId);
      events.push(...drawRes.events);
    }
  }
  player.spellsUsedThisTurn++;

  // Tháo thẻ spell khỏi hand
  player.hand.splice(cardIndex, 1);
  spellCard.zone = "GRAVEYARD";
  player.graveyard.push(spellCard);

  events.push({
    playerId,
    cardId: spellCard.cardId,
    cardName: def.name,
    message: `${playerId === "player1" ? "Player 1" : "Player 2"} kích hoạt Phép: ${def.name}!`,
    timestamp: Date.now(),
  });

  // --- THỰC THI HIỆU ỨNG PHÉP ---
  switch (spellCard.cardId) {
    case "S01": // Thức Ăn: Hồi 5 HP cho Player.
      player.hp = Math.min(player.maxHp, player.hp + 5);
      events.push({
        playerId,
        hp: player.hp,
        message: `${playerId === "player1" ? "Player 1" : "Player 2"} hồi 5 HP. HP hiện tại: ${player.hp}.`,
        timestamp: Date.now(),
      });
      break;

    case "S02": // Gọi Đàn: Rút 2 lá. Không sử dụng nếu hand đầy.
      if (player.hand.length >= 10) {
        events.push({
          playerId,
          message: "Bài trên tay đã đầy, Gọi Đàn không kích hoạt thêm rút bài.",
          timestamp: Date.now(),
        });
      } else {
        const d1 = drawCard(state, playerId);
        events.push(...d1.events);
        const d2 = drawCard(state, playerId);
        events.push(...d2.events);
      }
      break;

    case "S03": // Thay Gà
      if (player.fieldChicken) {
        const oldChicken = player.fieldChicken;
        oldChicken.zone = "HAND";
        oldChicken.currentHp = BAI_GA_CARD_POOL[oldChicken.cardId].maxHp; // hồi HP khi về tay

        // Xử lý Vũ khí / Trang bị liên kết
        const allAttached: CardRuntimeState[] = [];
        if (oldChicken.weapon) allAttached.push(oldChicken.weapon);
        oldChicken.equipment.forEach((e) => allAttached.push(e));

        if (allAttached.length > 0) {
          // Người chơi chọn giữ lại 1 món
          let keptItem: CardRuntimeState | null = null;
          if (keepItemInstanceId) {
            keptItem = allAttached.find((item) => item.instanceId === keepItemInstanceId) || null;
          }

          allAttached.forEach((item) => {
            if (keptItem && item.instanceId === keptItem.instanceId) {
              item.zone = "HAND";
              player.hand.push(item);
              events.push({
                playerId,
                cardName: BAI_GA_CARD_POOL[item.cardId].name,
                message: `Giữ lại món ${BAI_GA_CARD_POOL[item.cardId].name} về tay.`,
                timestamp: Date.now(),
              });
            } else {
              item.zone = "GRAVEYARD";
              player.graveyard.push(item);
              events.push({
                playerId,
                cardName: BAI_GA_CARD_POOL[item.cardId].name,
                message: `Hủy trang bị/vũ khí ${BAI_GA_CARD_POOL[item.cardId].name} đưa vào Mộ.`,
                timestamp: Date.now(),
              });
            }
          });
        }

        oldChicken.weapon = null;
        oldChicken.equipment = [];
        player.fieldChicken = null;
        player.hand.push(oldChicken);

        events.push({
          playerId,
          cardName: BAI_GA_CARD_POOL[oldChicken.cardId].name,
          message: `Đưa Gà ${BAI_GA_CARD_POOL[oldChicken.cardId].name} về tay để chuẩn bị thay thế.`,
          timestamp: Date.now(),
        });
      } else {
        events.push({
          playerId,
          message: "Không có Gà chính trên sân để thực hiện Thay Gà.",
          timestamp: Date.now(),
        });
      }
      break;

    case "S04": // Tiến Hóa: Gà +3 Damage cho đòn đánh tiếp theo trong lượt
      if (player.fieldChicken) {
        player.fieldChicken.temporaryDamageBonus += 3;
        events.push({
          playerId,
          message: `Gà chính ${BAI_GA_CARD_POOL[player.fieldChicken.cardId].name} được Tiến Hóa (+3 Damage cho đòn tiếp theo).`,
          timestamp: Date.now(),
        });
      }
      break;

    case "S05": // Hồi Sức: Gà hồi 4 HP (không vượt quá Max HP)
      if (player.fieldChicken) {
        const chickenDef = BAI_GA_CARD_POOL[player.fieldChicken.cardId];
        let maxHp = chickenDef.maxHp;
        // Kiểm tra E01 Mũ Sắt (+2 Max HP)
        if (player.fieldChicken.equipment.some((e) => e.cardId === "E01")) {
          maxHp += 2;
        }

        player.fieldChicken.currentHp = Math.min(maxHp, player.fieldChicken.currentHp + 4);
        events.push({
          playerId: playerId,
          message: `Hồi sức Gà ${chickenDef.name} +4 HP. HP hiện tại: ${player.fieldChicken.currentHp}/${maxHp}.`,
          timestamp: Date.now(),
        });
      }
      break;

    case "S06": // Cổng Không Gian: Chọn 1 Space hợp lệ khác
      if (targetSpace && targetSpace !== state.currentSpace) {
        // Kiểm tra xem Space này có nằm trong SelectedSpaces (2/3 không gian) của người chơi không
        if (!player.selectedSpaces.includes(targetSpace)) {
          events.push({
            playerId,
            message: `Không thể chuyển sang không gian ${targetSpace} vì nó không nằm trong bộ bài của bạn.`,
            timestamp: Date.now(),
          });
          break;
        }

        // Kiểm tra xem đối thủ có úp bẫy T03 - Ổ Gà không (Counter đổi không gian)
        const trapIndex = opponent.setTraps.findIndex((t) => t.cardId === "T03");
        if (trapIndex !== -1) {
          // Bị counter!
          const trap = opponent.setTraps[trapIndex];
          opponent.setTraps.splice(trapIndex, 1);
          trap.zone = "GRAVEYARD";
          opponent.graveyard.push(trap);

          events.push({
            playerId: opponentId,
            cardId: "T03",
            cardName: "Ổ Gà",
            message: `💥 Đối phương kích hoạt Bẫy úp: Ổ Gà! Hủy bỏ hành động đổi Không gian của bạn!`,
            timestamp: Date.now(),
          });
        } else {
          // Đổi không gian hợp lệ
          state.currentSpace = targetSpace;
          player.hasChangedSpaceThisTurn = true;
          events.push({
            space: targetSpace,
            message: `🌌 Không gian chiến trường chuyển đổi sang: ${targetSpace}!`,
            timestamp: Date.now(),
          });
        }
      }
      break;

    case "S07": // Cuồng Chiến: +4 Damage cho đòn đánh, sau đó tự nhận 2 Damage. Kết thúc lượt
      if (player.fieldChicken) {
        player.fieldChicken.temporaryDamageBonus += 4;
        player.fieldChicken.activeEffects.push("BERSERK_PENDING");
        events.push({
          playerId,
          message: `Cuồng Chiến kích hoạt: Gà nhận +4 Damage cho đòn tiếp theo, nhưng sẽ nhận 2 HP tự hủy sau đó.`,
          timestamp: Date.now(),
        });
      }
      break;

    case "S08": // Hồi Sinh: Đưa 1 Chicken từ Graveyard về Hand. Không chọn Boss.
      const validChicIndex = player.graveyard.findIndex(
        (c) => BAI_GA_CARD_POOL[c.cardId].type === "CHICKEN" && !BAI_GA_CARD_POOL[c.cardId].boss
      );
      if (validChicIndex !== -1) {
        const revived = player.graveyard.splice(validChicIndex, 1)[0];
        revived.zone = "HAND";
        revived.currentHp = BAI_GA_CARD_POOL[revived.cardId].maxHp;
        player.hand.push(revived);

        events.push({
          playerId,
          cardId: revived.cardId,
          cardName: BAI_GA_CARD_POOL[revived.cardId].name,
          message: `Hồi sinh thành công ${BAI_GA_CARD_POOL[revived.cardId].name} từ Graveyard về tay.`,
          timestamp: Date.now(),
        });
      } else {
        events.push({
          playerId,
          message: "Graveyard không có thẻ Gà thường nào phù hợp để hồi sinh.",
          timestamp: Date.now(),
        });
      }
      break;

    case "S09": // Tập Trung: Đòn tiếp theo không thể bị giảm Damage
      if (player.fieldChicken) {
        player.fieldChicken.activeEffects.push("FOCUS");
        events.push({
          playerId,
          message: `Đòn tấn công tiếp theo của Gà chính sẽ bỏ qua mọi lớp giáp bảo vệ.`,
          timestamp: Date.now(),
        });
      }
      break;

    case "S10": // Phép Màu: Xóa 1 negative effect trên Gà/Player
      if (player.fieldChicken) {
        player.fieldChicken.temporaryDamageReduction = 0;
        player.fieldChicken.activeEffects = player.fieldChicken.activeEffects.filter((e) => e !== "BERSERK_PENDING");
        events.push({
          playerId,
          message: "Phép Màu đã xóa toàn bộ trạng thái bất lợi tạm thời trên Gà chính.",
          timestamp: Date.now(),
        });
      }
      break;

    default:
      events.push({
        message: `TODO: Phép bài ${spellCard.cardId} chưa được định nghĩa hoàn toàn.`,
        timestamp: Date.now(),
      });
  }

  // Kết thúc lượt ngay lập tức đối với phép Cuồng Chiến S07 hoặc End-turn cards
  if (def.afterAction === "END_TURN") {
    const turnRes = endTurn(state);
    events.push(...turnRes.events);
  }

  return { state, events };
}

export function equipWeapon(state: BaiGaGameState, playerId: string, cardInstanceId: string): { state: BaiGaGameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  const player = state.players[playerId];

  if (!player.fieldChicken) {
    events.push({
      playerId,
      message: "Không có Gà trên sân để lắp vũ khí!",
      timestamp: Date.now(),
    });
    return { state, events };
  }

  if (player.fieldChicken.weapon !== null) {
    events.push({
      playerId,
      message: "Gà đã trang bị 1 vũ khí rồi! Không thể trang bị thêm.",
      timestamp: Date.now(),
    });
    return { state, events };
  }

  const cardIndex = player.hand.findIndex((c) => c.instanceId === cardInstanceId);
  if (cardIndex === -1) return { state, events };

  const weaponCard = player.hand.splice(cardIndex, 1)[0];
  weaponCard.zone = "FIELD";
  player.fieldChicken.weapon = weaponCard;

  events.push({
    playerId,
    cardId: weaponCard.cardId,
    cardName: BAI_GA_CARD_POOL[weaponCard.cardId].name,
    message: `${playerId === "player1" ? "Player 1" : "Player 2"} trang bị Vũ khí ${BAI_GA_CARD_POOL[weaponCard.cardId].name} cho Gà!`,
    timestamp: Date.now(),
  });

  return { state, events };
}

export function equipEquipment(state: BaiGaGameState, playerId: string, cardInstanceId: string): { state: BaiGaGameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  const player = state.players[playerId];

  if (!player.fieldChicken) {
    events.push({
      playerId,
      message: "Không có Gà trên sân để lắp trang bị!",
      timestamp: Date.now(),
    });
    return { state, events };
  }

  if (player.fieldChicken.equipment.length >= 2) {
    events.push({
      playerId,
      message: "Gà đã trang bị tối đa 2 trang bị! Không thể gắn thêm.",
      timestamp: Date.now(),
    });
    return { state, events };
  }

  const cardIndex = player.hand.findIndex((c) => c.instanceId === cardInstanceId);
  if (cardIndex === -1) return { state, events };

  const equipCard = player.hand.splice(cardIndex, 1)[0];
  equipCard.zone = "FIELD";
  player.fieldChicken.equipment.push(equipCard);

  // E01 - Mũ Sắt: +2 Max HP và +2 HP hiện tại
  if (equipCard.cardId === "E01") {
    player.fieldChicken.maxHp += 2;
    player.fieldChicken.currentHp += 2;
  }

  events.push({
    playerId,
    cardId: equipCard.cardId,
    cardName: BAI_GA_CARD_POOL[equipCard.cardId].name,
    message: `${playerId === "player1" ? "Player 1" : "Player 2"} gắn Trang bị ${BAI_GA_CARD_POOL[equipCard.cardId].name} cho Gà!`,
    timestamp: Date.now(),
  });

  return { state, events };
}

export function setTrap(state: BaiGaGameState, playerId: string, cardInstanceId: string): { state: BaiGaGameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  const player = state.players[playerId];

  if (player.setTraps.length >= 2) {
    events.push({
      playerId,
      message: "Đã đạt giới hạn tối đa 2 bẫy úp trên bàn! Hãy chờ bẫy kích hoạt.",
      timestamp: Date.now(),
    });
    return { state, events };
  }

  const cardIndex = player.hand.findIndex((c) => c.instanceId === cardInstanceId);
  if (cardIndex === -1) return { state, events };

  const trapCard = player.hand.splice(cardIndex, 1)[0];
  trapCard.zone = "FIELD";
  player.setTraps.push(trapCard);

  events.push({
    playerId,
    cardId: trapCard.cardId,
    cardName: BAI_GA_CARD_POOL[trapCard.cardId].name,
    message: `${playerId === "player1" ? "Player 1" : "Player 2"} úp sấp 1 lá Bẫy trên sân.`,
    timestamp: Date.now(),
  });

  return { state, events };
}

// Thực hiện đòn tấn công
export function executeAttack(state: BaiGaGameState, attackerPlayerId: string): { state: BaiGaGameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  const player = state.players[attackerPlayerId];
  const opponentId = attackerPlayerId === "player1" ? "player2" : "player1";
  const opponent = state.players[opponentId];

  const attackerChicken = player.fieldChicken;

  // 1. Kiểm tra điều kiện Gà tấn công
  if (!attackerChicken) {
    events.push({
      playerId: attackerPlayerId,
      message: "Không có Gà chính trên sân để thực hiện tấn công!",
      timestamp: Date.now(),
    });
    return { state, events };
  }

  // Cấm tấn công trong lượt đầu được triệu hồi trừ khi có E04 (Cánh Máy)
  const isSummonedThisTurn = attackerChicken.summonTurn === state.turnNumber;
  const hasHaste = attackerChicken.equipment.some((e) => e.cardId === "E04");
  if (isSummonedThisTurn && !hasHaste) {
    events.push({
      playerId: attackerPlayerId,
      message: `${BAI_GA_CARD_POOL[attackerChicken.cardId].name} bị mất thế chủ động (triệu hồi lượt này) nên chưa thể tấn công!`,
      timestamp: Date.now(),
    });
    return { state, events };
  }

  // Kiểm tra lượt tấn công
  const maxAttacks = attackerChicken.cardId === "G12" && (state.currentSpace === "DUNGEON" || attackerChicken.equipment.some(e => e.cardId === "E03")) ? 2 : 1;
  if (attackerChicken.attackCountThisTurn >= maxAttacks) {
    events.push({
      playerId: attackerPlayerId,
      message: `${BAI_GA_CARD_POOL[attackerChicken.cardId].name} đã hết lượt tấn công trong vòng đấu này.`,
      timestamp: Date.now(),
    });
    return { state, events };
  }

  events.push({
    playerId: attackerPlayerId,
    message: `🐓 ${BAI_GA_CARD_POOL[attackerChicken.cardId].name} của ${attackerPlayerId === "player1" ? "Player 1" : "Player 2"} phát động tấn công!`,
    timestamp: Date.now(),
  });

  // 2. Kiểm tra Bẫy / Counter (T01 - Vỏ Trứng, T02 - Mổ Phản Công)
  // Chỉ 1 bẫy có thể counter. Ưu tiên bẫy đầu tiên trong danh sách úp.
  let isAttackCanceled = false;
  let trapDamageModifier = 0;
  let trapReflectDamage = 0;

  const targetTrapIndex = opponent.setTraps.findIndex((t) => t.cardId === "T01" || t.cardId === "T02");
  if (targetTrapIndex !== -1) {
    const triggeredTrap = opponent.setTraps[targetTrapIndex];
    opponent.setTraps.splice(targetTrapIndex, 1);
    triggeredTrap.zone = "GRAVEYARD";
    opponent.graveyard.push(triggeredTrap);

    if (triggeredTrap.cardId === "T01") {
      trapDamageModifier = -4;
      events.push({
        playerId: opponentId,
        cardId: "T01",
        cardName: "Vỏ Trứng",
        message: `💥 Đối thủ lật Bẫy úp: Vỏ Trứng! Giảm 4 sát thương của đòn đánh này.`,
        timestamp: Date.now(),
      });
    } else if (triggeredTrap.cardId === "T02") {
      trapReflectDamage = 3;
      events.push({
        playerId: opponentId,
        cardId: "T02",
        cardName: "Mổ Phản Công",
        message: `💥 Đối thủ lật Bẫy úp: Mổ Phản Công! Gây ngược lại 3 damage lên Gà tấn công.`,
        timestamp: Date.now(),
      });
    }
  }

  // 3. Thực thi tính toán Damage
  attackerChicken.attackCountThisTurn++;
  attackerChicken.hasAttackedThisTurn = true;
  attackerChicken.lastAttackTurn = state.turnNumber;

  const targetChicken = opponent.fieldChicken;
  const isFocusApplied = attackerChicken.activeEffects.includes("FOCUS");
  const ignoreReduction = attackerChicken.weapon?.cardId === "W03" ? 2 : 0;
  const hasEggBomb = attackerChicken.weapon?.cardId === "W04";
  const hasCornGun = attackerChicken.weapon?.cardId === "W05";

  if (targetChicken && !hasCornGun) {
    // A TẤN CÔNG B (GÀ ĐẤU GÀ)
    let attackDamage = getChickenDamage(attackerChicken, state.currentSpace, targetChicken);
    // Cộng các bonus/sửa đổi tạm thời
    attackDamage += trapDamageModifier;
    attackDamage = Math.max(0, attackDamage);

    // Tính toán giáp phòng ngự của target
    let targetReduction = getDamageReduction(targetChicken, state.currentSpace, isFocusApplied);
    // Kiếm Gà bỏ qua 2 giảm damage
    targetReduction = Math.max(0, targetReduction - ignoreReduction);

    const finalDamage = Math.max(0, attackDamage - targetReduction);

    // B chịu damage
    // Kiểm tra chặn hoàn toàn đòn đánh 1 lần/trận của Gà Hộ Mệnh G16 (Heaven/Adaptive)
    const isGuardianBlock = targetChicken.cardId === "G16" && !opponent.guardianChickenUsed;
    if (isGuardianBlock) {
      opponent.guardianChickenUsed = true;
      targetChicken.guardianTriggered = true;
      events.push({
        playerId: opponentId,
        message: `🛡️ Hiệu ứng Gà Hộ Mệnh kích hoạt: Chặn hoàn toàn đòn đánh từ đối thủ!`,
        timestamp: Date.now(),
      });
    } else {
      // Nhận damage
      targetChicken.currentHp -= finalDamage;
      events.push({
        playerId: attackerPlayerId,
        damage: finalDamage,
        message: `${BAI_GA_CARD_POOL[attackerChicken.cardId].name} gây ${finalDamage} damage lên ${BAI_GA_CARD_POOL[targetChicken.cardId].name}. (HP còn: ${targetChicken.currentHp}).`,
        timestamp: Date.now(),
      });

      // Bom Trứng gây 1 damage lên player đối thủ
      if (hasEggBomb) {
        const opponentHasCornGun = opponent.fieldChicken?.weapon?.cardId === "W05";
        const eggBombDmg = opponentHasCornGun ? 0 : 1;
        opponent.hp -= eggBombDmg;
        events.push({
          playerId: attackerPlayerId,
          damage: eggBombDmg,
          message: opponentHasCornGun
            ? `🛡️ Súng Bắp của đối thủ đã chặn đứng sát thương Bom Trứng trực tiếp!`
            : `💣 Hiệu ứng Bom Trứng: Gây thêm 1 damage trực tiếp lên HP đối thủ (HP đối thủ còn: ${opponent.hp}).`,
          timestamp: Date.now(),
        });
      }
    }

    // Kiểm tra chết và trigger bẫy T04 (Gà Giả Chết)
    if (targetChicken.currentHp <= 0) {
      const p2TrapIndex = opponent.setTraps.findIndex((t) => t.cardId === "T04");
      if (p2TrapIndex !== -1) {
        // Kích hoạt bẫy Giả chết cứu gà
        const survivalTrap = opponent.setTraps[p2TrapIndex];
        opponent.setTraps.splice(p2TrapIndex, 1);
        survivalTrap.zone = "GRAVEYARD";
        opponent.graveyard.push(survivalTrap);

        targetChicken.currentHp = 1;
        events.push({
          playerId: opponentId,
          cardId: "T04",
          cardName: "Gà Giả Chết",
          message: `🪤 Đối thủ kích hoạt Bẫy úp: Gà Giả Chết! Gà chính của đối phương giữ lại 1 HP.`,
          timestamp: Date.now(),
        });
      }
    }

    // Kiểm tra B phản công (chỉ phản công nếu còn sống và không bị tiêu diệt)
    if (targetChicken.currentHp > 0 && !isAttackCanceled) {
      let counterDamage = getChickenDamage(targetChicken, state.currentSpace, attackerChicken);
      let attackerReduction = getDamageReduction(attackerChicken, state.currentSpace, false);

      const finalCounter = Math.max(0, counterDamage - attackerReduction);
      attackerChicken.currentHp -= finalCounter;

      events.push({
        playerId: opponentId,
        damage: finalCounter,
        message: `↩️ ${BAI_GA_CARD_POOL[targetChicken.cardId].name} phản công gây ${finalCounter} damage lên ${BAI_GA_CARD_POOL[attackerChicken.cardId].name}. (HP còn: ${attackerChicken.currentHp}).`,
        timestamp: Date.now(),
      });
    }

    // Xử lý Trap phản sát thương T02 nếu được lật
    if (trapReflectDamage > 0 && attackerChicken.currentHp > 0) {
      attackerChicken.currentHp -= trapReflectDamage;
      events.push({
        playerId: opponentId,
        damage: trapReflectDamage,
        message: `💥 Sát thương phản hồi từ bẫy làm ${BAI_GA_CARD_POOL[attackerChicken.cardId].name} mất thêm 3 HP. (HP còn: ${attackerChicken.currentHp}).`,
        timestamp: Date.now(),
      });
    }

    // Cuồng Chiến tự hủy 2 damage sau khi attack
    if (attackerChicken.activeEffects.includes("BERSERK_PENDING")) {
      attackerChicken.currentHp -= 2;
      events.push({
        playerId: attackerPlayerId,
        damage: 2,
        message: `💢 Phản chấn Cuồng Chiến: ${BAI_GA_CARD_POOL[attackerChicken.cardId].name} tự nhận 2 damage sau đòn đánh. (HP còn: ${attackerChicken.currentHp}).`,
        timestamp: Date.now(),
      });
    }

    // Dọn dẹp gà chết
    if (targetChicken.currentHp <= 0) {
      destroyChicken(state, opponentId);
    }
    if (attackerChicken.currentHp <= 0) {
      destroyChicken(state, attackerPlayerId);
    }
  } else {
    // TẤN CÔNG TRỰC TIẾP (Player HP) - Do không có gà hoặc dùng Súng Bắp
    let directDamage = getChickenDamage(attackerChicken, state.currentSpace);
    directDamage += trapDamageModifier;
    directDamage = Math.max(0, directDamage);

    const opponentHasCornGun = opponent.fieldChicken?.weapon?.cardId === "W05";
    const finalDirectDamage = opponentHasCornGun ? 0 : directDamage;

    opponent.hp -= finalDirectDamage;
    events.push({
      playerId: attackerPlayerId,
      damage: finalDirectDamage,
      message: opponentHasCornGun
        ? `🛡️ Súng Bắp của đối thủ đã chặn đứng đòn tấn công trực tiếp!`
        : `💥 Đòn đánh trực tiếp! Gây ${directDamage} damage lên HP đối phương. (HP đối phương còn: ${opponent.hp}).`,
      timestamp: Date.now(),
    });

    // Cuồng Chiến tự hủy 2 damage
    if (attackerChicken.activeEffects.includes("BERSERK_PENDING")) {
      attackerChicken.currentHp -= 2;
      events.push({
        playerId: attackerPlayerId,
        damage: 2,
        message: `💢 Phản chấn Cuồng Chiến: Gà tấn công tự nhận 2 damage. (HP còn: ${attackerChicken.currentHp}).`,
        timestamp: Date.now(),
      });
    }

    if (attackerChicken.currentHp <= 0) {
      destroyChicken(state, attackerPlayerId);
    }
  }

  // 4. Xóa các trạng thái tạm thời sau đòn đánh
  if (player.fieldChicken) {
    player.fieldChicken.temporaryDamageBonus = 0;
    player.fieldChicken.activeEffects = player.fieldChicken.activeEffects.filter(
      (e) => e !== "FOCUS" && e !== "BERSERK_PENDING"
    );
  }

  // 5. Kiểm tra kết quả trận đấu
  checkWinCondition(state);

  // 6. Kết thúc lượt nếu là đòn đánh thứ 2 của Gà Chọi, hoặc đòn Cuồng Chiến đã dùng
  if (attackerChicken && attackerChicken.cardId === "G12" && attackerChicken.attackCountThisTurn >= 2) {
    const endRes = endTurn(state);
    events.push(...endRes.events);
  }

  return { state, events };
}

// Hủy Gà và chuyển vào Graveyard
export function destroyChicken(state: BaiGaGameState, playerId: string) {
  const player = state.players[playerId];
  if (!player.fieldChicken) return;

  const chicken = player.fieldChicken;
  player.fieldChicken = null;
  chicken.zone = "GRAVEYARD";

  // Tháo toàn bộ trang bị / vũ khí gắn kèm gửi vào Graveyard
  if (chicken.weapon) {
    chicken.weapon.zone = "GRAVEYARD";
    player.graveyard.push(chicken.weapon);
    chicken.weapon = null;
  }
  chicken.equipment.forEach((e) => {
    e.zone = "GRAVEYARD";
    player.graveyard.push(e);
  });
  chicken.equipment = [];

  player.graveyard.push(chicken);

  state.eventLog.push({
    playerId,
    cardId: chicken.cardId,
    message: `💀 Gà chính của ${playerId === "player1" ? "Player 1" : "Player 2"} (${BAI_GA_CARD_POOL[chicken.cardId].name}) đã bị tiêu diệt và gửi vào Mộ bài.`,
    timestamp: Date.now(),
  });

  // Hiệu ứng riêng: G17 Gà Thần: Khi bị hạ -> Player hồi 3 HP (Adaptive)
  if (chicken.cardId === "G17") {
    player.hp = Math.min(player.maxHp, player.hp + 3);
    state.eventLog.push({
      playerId,
      message: `✨ Hiệu ứng Gà Thần: ${playerId === "player1" ? "Player 1" : "Player 2"} hồi 3 HP. HP hiện tại: ${player.hp}.`,
      timestamp: Date.now(),
    });
  }

  // Hiệu ứng riêng: G18 Phượng Hoàng: Sau 1 lượt hồi sinh (Heaven Exclusive)
  const isPhoenixHeaven = chicken.cardId === "G18" && (state.currentSpace === "HEAVEN" || chicken.equipment.some((e) => e.cardId === "E03"));
  if (isPhoenixHeaven) {
    chicken.phoenixReviveTurn = state.turnNumber + 2; // Hồi sinh ở đầu lượt tiếp theo của Player này (turnNumber + 2)
    state.eventLog.push({
      playerId,
      message: `🔥 Hiệu ứng Phượng Hoàng: Phượng Hoàng sẽ tự hồi sinh từ đống tro tàn sau 1 lượt đấu.`,
      timestamp: Date.now(),
    });
  }
}

// Thay đổi Không Gian
export function changeSpace(state: BaiGaGameState, playerId: string, targetSpace: SpaceType): { state: BaiGaGameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  const player = state.players[playerId];

  if (player.hasChangedSpaceThisTurn) {
    events.push({
      playerId,
      message: "Bạn đã đổi không gian một lần trong lượt này rồi! Không thể thực hiện thêm.",
      timestamp: Date.now(),
    });
    return { state, events };
  }

  // Tìm bẫy T03 - Ổ Gà của đối thủ để counter
  const opponentId = playerId === "player1" ? "player2" : "player1";
  const opponent = state.players[opponentId];
  const trapIndex = opponent.setTraps.findIndex((t) => t.cardId === "T03");

  if (trapIndex !== -1) {
    // Bị counter!
    const trap = opponent.setTraps[trapIndex];
    opponent.setTraps.splice(trapIndex, 1);
    trap.zone = "GRAVEYARD";
    opponent.graveyard.push(trap);

    events.push({
      playerId: opponentId,
      cardId: "T03",
      cardName: "Ổ Gà",
      message: `💥 Đối phương kích hoạt Bẫy úp: Ổ Gà! Hành động đổi Không gian bị ngăn chặn hoàn toàn.`,
      timestamp: Date.now(),
    });
    player.hasChangedSpaceThisTurn = true; // Vẫn tính là đã dùng lượt đổi không gian
  } else {
    state.currentSpace = targetSpace;
    player.hasChangedSpaceThisTurn = true;
    events.push({
      space: targetSpace,
      message: `🌌 Không gian chiến trường đã chuyển đổi thành công sang: ${targetSpace}!`,
      timestamp: Date.now(),
    });
  }

  return { state, events };
}

// Kết thúc lượt đấu
export function endTurn(state: BaiGaGameState): { state: BaiGaGameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  const player = state.players[state.activePlayerId];

  events.push({
    playerId: state.activePlayerId,
    message: `${state.activePlayerId === "player1" ? "Player 1" : "Player 2"} kết thúc lượt đi.`,
    timestamp: Date.now(),
  });

  // Chuyển lượt
  state.activePlayerId = state.activePlayerId === "player1" ? "player2" : "player1";
  state.turnNumber++;

  const nextPlayer = state.players[state.activePlayerId];
  nextPlayer.hasChangedSpaceThisTurn = false;
  nextPlayer.hasUsedActionThisTurn = false;
  nextPlayer.damageReducedThisTurn = 0;
  nextPlayer.spellsUsedThisTurn = 0;

  events.push({
    playerId: state.activePlayerId,
    message: `=== LƯỢT ĐI ${state.turnNumber}: ${state.activePlayerId === "player1" ? "Player 1" : "Player 2"} ===`,
    timestamp: Date.now(),
  });

  // Reset lượt tấn công cho Gà chính
  if (nextPlayer.fieldChicken) {
    nextPlayer.fieldChicken.attackCountThisTurn = 0;
    nextPlayer.fieldChicken.hasAttackedThisTurn = false;
  }

  // --- TRIGGER ĐẦU LƯỢT (START OF TURN ABILITIES) ---

  // G05 — Gà Nông Dân: Hồi 1 HP đầu lượt nếu ở Grassland
  if (
    nextPlayer.fieldChicken &&
    nextPlayer.fieldChicken.cardId === "G05" &&
    (state.currentSpace === "GRASSLAND" || nextPlayer.fieldChicken.equipment.some((e) => e.cardId === "E03"))
  ) {
    const maxHp = nextPlayer.fieldChicken.maxHp + (nextPlayer.fieldChicken.equipment.some((e) => e.cardId === "E01") ? 2 : 0);
    nextPlayer.fieldChicken.currentHp = Math.min(maxHp, nextPlayer.fieldChicken.currentHp + 1);
    events.push({
      playerId: state.activePlayerId,
      message: `🌾 Hiệu ứng Gà Nông Dân: Hồi 1 HP. HP Gà: ${nextPlayer.fieldChicken.currentHp}/${maxHp}.`,
      timestamp: Date.now(),
    });
  }

  // G06 — Gà Mẹ: Tạo 1 Gà Con vào tay mỗi đầu lượt
  if (
    nextPlayer.fieldChicken &&
    nextPlayer.fieldChicken.cardId === "G06" &&
    (state.currentSpace === "GRASSLAND" || nextPlayer.fieldChicken.equipment.some((e) => e.cardId === "E03"))
  ) {
    if (nextPlayer.hand.length < 10) {
      const chick = createRuntimeCard("G01", state.activePlayerId);
      chick.zone = "HAND";
      nextPlayer.hand.push(chick);
      events.push({
        playerId: state.activePlayerId,
        message: `🐣 Hiệu ứng Gà Mẹ: Tạo 1 lá Gà Con vào tay.`,
        timestamp: Date.now(),
      });
    } else {
      events.push({
        playerId: state.activePlayerId,
        message: `Bài trên tay của Gà Mẹ đã đầy 10 lá, không thể nhận thêm Gà Con.`,
        timestamp: Date.now(),
      });
    }
  }

  // G10 — Gà Quỷ: +1 Damage đầu lượt ở Dungeon (Tối đa 8)
  if (
    nextPlayer.fieldChicken &&
    nextPlayer.fieldChicken.cardId === "G10" &&
    (state.currentSpace === "DUNGEON" || nextPlayer.fieldChicken.equipment.some((e) => e.cardId === "E03"))
  ) {
    if (nextPlayer.fieldChicken.demonBonus === undefined) nextPlayer.fieldChicken.demonBonus = 0;
    if (nextPlayer.fieldChicken.demonBonus < 6) {
      nextPlayer.fieldChicken.demonBonus += 1;
      const curAtk = getChickenDamage(nextPlayer.fieldChicken, state.currentSpace);
      events.push({
        playerId: state.activePlayerId,
        message: `👹 Hiệu ứng Gà Quỷ: Sức mạnh quỷ dữ tăng! Sát thương hiện tại: ${curAtk}.`,
        timestamp: Date.now(),
      });
    }
  }

  // Kiểm tra hồi sinh Phượng Hoàng (G18)
  // Phượng Hoàng hồi sinh sau 1 lượt (lượt tiếp theo của chủ sở hữu)
  const phoenixInGraveyardIndex = nextPlayer.graveyard.findIndex(
    (c) => c.cardId === "G18" && c.phoenixReviveTurn !== undefined && c.phoenixReviveTurn !== null
  );
  if (phoenixInGraveyardIndex !== -1) {
    const phoenix = nextPlayer.graveyard[phoenixInGraveyardIndex];
    if (phoenix.phoenixReviveTurn && state.turnNumber >= phoenix.phoenixReviveTurn) {
      // Hồi sinh!
      nextPlayer.graveyard.splice(phoenixInGraveyardIndex, 1);
      phoenix.zone = "FIELD";
      phoenix.currentHp = 5;
      phoenix.maxHp = 10;
      phoenix.summonTurn = state.turnNumber;
      phoenix.phoenixReviveTurn = null;

      // Đưa lên sân nếu slot trống
      if (nextPlayer.fieldChicken === null) {
        nextPlayer.fieldChicken = phoenix;
        events.push({
          playerId: state.activePlayerId,
          message: `🔥 Phượng Hoàng tái sinh từ đống tro tàn! Tự động triệu hồi lên sân đấu với 5 HP.`,
          timestamp: Date.now(),
        });
      } else {
        // Nếu slot đã bị chiếm bởi gà khác -> Trả về tay
        phoenix.zone = "HAND";
        nextPlayer.hand.push(phoenix);
        events.push({
          playerId: state.activePlayerId,
          message: `🔥 Phượng Hoàng tái sinh nhưng sân đã có Gà chính! Trở về tay người chơi với 5 HP.`,
          timestamp: Date.now(),
        });
      }
    }
  }

  // Tự động rút bài cho người chơi tiếp theo
  const drawRes = drawCard(state, state.activePlayerId);
  events.push(...drawRes.events);

  return { state, events };
}

// Kiểm tra điều kiện thắng
export function checkWinCondition(state: BaiGaGameState): string | null {
  const p1 = state.players.player1;
  const p2 = state.players.player2;

  if (p1.hp <= 0 && p2.hp <= 0) {
    // Cả hai cùng hết máu -> Hòa hoặc người tấn công thua tùy thiết kế. Ta ưu tiên xử hòa.
    state.winner = null;
    state.gameOver = true;
    return "DRAW";
  }

  if (p1.hp <= 0) {
    state.winner = "player2";
    state.gameOver = true;
    return "player2";
  }

  if (p2.hp <= 0) {
    state.winner = "player1";
    state.gameOver = true;
    return "player1";
  }

  return null;
}

// Lấy danh sách các hành động hợp lệ hiện tại
export interface LegalAction {
  type: "SUMMON" | "PLAY_SPELL" | "EQUIP_WEAPON" | "EQUIP_EQUIPMENT" | "SET_TRAP" | "ATTACK" | "CHANGE_SPACE" | "END_TURN";
  instanceId?: string;
  cardId?: string;
  space?: SpaceType;
}

export function getLegalActions(state: BaiGaGameState, playerId: string): LegalAction[] {
  const actions: LegalAction[] = [];
  const player = state.players[playerId];

  if (state.gameOver || state.activePlayerId !== playerId) {
    return actions;
  }

  // 1. END_TURN là luôn hợp lệ
  actions.push({ type: "END_TURN" });

  // 2. Tấn công (ATTACK)
  if (player.fieldChicken) {
    const chicken = player.fieldChicken;
    const isSummonedThisTurn = chicken.summonTurn === state.turnNumber;
    const hasHaste = chicken.equipment.some((e) => e.cardId === "E04");
    const maxAttacks = chicken.cardId === "G12" && (state.currentSpace === "DUNGEON" || chicken.equipment.some(e => e.cardId === "E03")) ? 2 : 1;

    const canAttack = (!isSummonedThisTurn || hasHaste) && chicken.attackCountThisTurn < maxAttacks;
    if (canAttack) {
      actions.push({ type: "ATTACK" });
    }
  }

  // 3. Đổi không gian bằng thẻ Cổng Không Gian (CHANGE_SPACE)
  // Luật mới: bắt buộc dùng lá Spell Cổng Không Gian (S06) có sẵn trong tay.
  // Nên ta chỉ duyệt bài phép để đổi không gian.

  // 4. Duyệt bài trên tay
  player.hand.forEach((card) => {
    const def = BAI_GA_CARD_POOL[card.cardId];

    if (def.type === "CHICKEN") {
      // Triệu hồi: Chỉ khi trên sân chưa có Gà & Không gian hợp lệ nếu độc quyền
      const canSummon =
        player.fieldChicken === null &&
        (def.availability !== "SPACE_EXCLUSIVE" || def.space === state.currentSpace);
      if (canSummon) {
        actions.push({ type: "SUMMON", instanceId: card.instanceId, cardId: card.cardId });
      }
    } else if (def.type === "SPELL") {
      if (card.cardId === "S06") {
        // Phép Cổng Không gian: Đổi sang 1 trong 2 không gian được chọn trong Deck mà khác không gian hiện tại
        if (!player.hasChangedSpaceThisTurn) {
          player.selectedSpaces.forEach((space) => {
            if (space !== state.currentSpace) {
              actions.push({
                type: "PLAY_SPELL",
                instanceId: card.instanceId,
                cardId: card.cardId,
                space,
              });
            }
          });
        }
      } else {
        // Phép bình thường
        // S02 Gọi đàn: Chỉ dùng khi hand chưa đầy
        if (card.cardId === "S02" && player.hand.length >= 10) {
          // Hand đầy không cho gọi đàn
        } else {
          actions.push({ type: "PLAY_SPELL", instanceId: card.instanceId, cardId: card.cardId });
        }
      }
    } else if (def.type === "WEAPON") {
      // Lắp Vũ khí: Khi có gà và chưa có vũ khí
      if (player.fieldChicken && player.fieldChicken.weapon === null) {
        actions.push({ type: "EQUIP_WEAPON", instanceId: card.instanceId, cardId: card.cardId });
      }
    } else if (def.type === "EQUIPMENT") {
      // Lắp Trang bị: Khi có gà và số lượng trang bị < 2
      if (player.fieldChicken && player.fieldChicken.equipment.length < 2) {
        actions.push({ type: "EQUIP_EQUIPMENT", instanceId: card.instanceId, cardId: card.cardId });
      }
    } else if (def.type === "TRAP") {
      // Úp bẫy: Khi số lượng bẫy úp < 2
      if (player.setTraps.length < 2) {
        actions.push({ type: "SET_TRAP", instanceId: card.instanceId, cardId: card.cardId });
      }
    }
  });

  return actions;
}

// ============================================================================
// 6. BOT HEURISTIC ENGINE (EASY & HARD)
// ============================================================================

// Clone sâu trạng thái để mô phỏng (Simulate) nước đi
function deepCloneState(state: BaiGaGameState): BaiGaGameState {
  return JSON.parse(JSON.stringify(state));
}

// Đánh giá điểm (Heuristic score) cho một trạng thái game đối với 1 người chơi
export function evaluateState(state: BaiGaGameState, playerId: string): number {
  const player = state.players[playerId];
  const opponentId = playerId === "player1" ? "player2" : "player1";
  const opponent = state.players[opponentId];

  if (state.gameOver) {
    if (state.winner === playerId) return 10000;
    if (state.winner === opponentId) return -10000;
    return 0; // Hòa
  }

  let score = 0;

  // 1. HP của Player (Ưu tiên cao)
  score += player.hp * 100;
  score -= opponent.hp * 100;

  // 2. Gà chính trên sân
  if (player.fieldChicken) {
    const chicken = player.fieldChicken;
    score += 150; // Điểm có gà trên sân
    score += chicken.currentHp * 20;

    // Sát thương của gà
    const damage = getChickenDamage(chicken, state.currentSpace, opponent.fieldChicken);
    score += damage * 25;

    // Điểm cho vũ khí và trang bị
    if (chicken.weapon) score += 50;
    score += chicken.equipment.length * 40;

    // Điểm cộng nếu là Boss đúng không gian phù hợp
    const chickenDef = BAI_GA_CARD_POOL[chicken.cardId];
    if (chickenDef.boss && state.currentSpace === chickenDef.space) {
      score += 100;
    }
  } else {
    score -= 200; // Phạt cực nặng nếu không có gà bảo vệ
  }

  // Đối thủ có gà chính trên sân
  if (opponent.fieldChicken) {
    const chicken = opponent.fieldChicken;
    score -= 150;
    score -= chicken.currentHp * 20;
    const damage = getChickenDamage(chicken, state.currentSpace, player.fieldChicken);
    score -= damage * 25;
    if (chicken.weapon) score -= 50;
    score -= chicken.equipment.length * 40;
  }

  // 3. Số bài trên tay
  score += player.hand.length * 30;
  score -= opponent.hand.length * 30;

  // 4. Số bẫy úp trên bàn
  score += player.setTraps.length * 20;
  score -= opponent.setTraps.length * 20;

  return score;
}

// Lấy nước đi tối ưu nhất cho Bot
export function getBaiGaBotMove(state: BaiGaGameState, playerId: string, difficulty: "EASY" | "HARD"): LegalAction {
  const legalActions = getLegalActions(state, playerId);

  if (legalActions.length === 0) {
    return { type: "END_TURN" };
  }

  // Chế độ DỄ: Có 30% đánh ngẫu nhiên, 70% đi nước tối ưu
  if (difficulty === "EASY" && Math.random() < 0.3) {
    const randomIdx = Math.floor(Math.random() * legalActions.length);
    return legalActions[randomIdx];
  }

  // Duyệt qua toàn bộ nước đi hợp lệ để tìm nước có điểm Heuristic cao nhất
  let bestScore = -Infinity;
  let bestAction = legalActions[0];

  legalActions.forEach((action) => {
    // Mô phỏng nước đi
    const clonedState = deepCloneState(state);
    let simulatedEvents: GameEvent[] = [];

    try {
      if (action.type === "SUMMON" && action.instanceId) {
        const res = summonChicken(clonedState, playerId, action.instanceId);
        simulatedEvents = res.events;
      } else if (action.type === "PLAY_SPELL" && action.instanceId) {
        // Với Thay Gà (S03), bot tự chọn giữ món trang bị đầu tiên nếu có
        let keepId: string | undefined;
        const p = clonedState.players[playerId];
        if (action.cardId === "S03" && p.fieldChicken) {
          if (p.fieldChicken.weapon) keepId = p.fieldChicken.weapon.instanceId;
          else if (p.fieldChicken.equipment.length > 0) keepId = p.fieldChicken.equipment[0].instanceId;
        }

        const res = playSpell(clonedState, playerId, action.instanceId, action.space, keepId);
        simulatedEvents = res.events;
      } else if (action.type === "EQUIP_WEAPON" && action.instanceId) {
        const res = equipWeapon(clonedState, playerId, action.instanceId);
        simulatedEvents = res.events;
      } else if (action.type === "EQUIP_EQUIPMENT" && action.instanceId) {
        const res = equipEquipment(clonedState, playerId, action.instanceId);
        simulatedEvents = res.events;
      } else if (action.type === "SET_TRAP" && action.instanceId) {
        const res = setTrap(clonedState, playerId, action.instanceId);
        simulatedEvents = res.events;
      } else if (action.type === "ATTACK") {
        const res = executeAttack(clonedState, playerId);
        simulatedEvents = res.events;
      } else if (action.type === "CHANGE_SPACE" && action.space) {
        const res = changeSpace(clonedState, playerId, action.space);
        simulatedEvents = res.events;
      } else if (action.type === "END_TURN") {
        const res = endTurn(clonedState);
        simulatedEvents = res.events;
      }

      // Đánh giá điểm sau khi mô phỏng hành động
      const score = evaluateState(clonedState, playerId);

      // Ưu tiên cực cao cho các nước đi trực tiếp hạ gục đối thủ hoặc dọn gà đối phương
      const wonGame = clonedState.gameOver && clonedState.winner === playerId;
      const opponentChickenDead = state.players[playerId === "player1" ? "player2" : "player1"].fieldChicken !== null &&
                                  clonedState.players[playerId === "player1" ? "player2" : "player1"].fieldChicken === null;

      let finalScore = score;
      if (wonGame) finalScore += 5000;
      if (opponentChickenDead) finalScore += 500;

      // Không tự sát: Phạt nếu làm chết Gà của mình vô lý
      const botChickenDead = state.players[playerId].fieldChicken !== null &&
                             clonedState.players[playerId].fieldChicken === null;
      if (botChickenDead && action.type === "ATTACK" && !wonGame) {
        finalScore -= 300;
      }

      if (finalScore > bestScore) {
        bestScore = finalScore;
        bestAction = action;
      }
    } catch (err) {
      // Bỏ qua nước đi lỗi trong mô phỏng
    }
  });

  return bestAction;
}
