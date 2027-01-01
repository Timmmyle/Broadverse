export interface GameRole {
  name: string;
  description: string;
}

export interface GameFaq {
  q: string;
  a: string;
}

export interface GameSeoInfo {
  slug: string;
  gameType: "TIC_TAC_TOE" | "CARO" | "BATTLESHIP" | "BAU_CUA" | "O_AN_QUAN" | "WEREWOLF" | "BAI_GA";
  name: string;
  title: string;
  description: string;
  tagline: string;
  intro: string;
  playerCount: string;
  rules: string[];
  roles?: GameRole[];
  howToPlay: string[];
  faqs: GameFaq[];
  anchorText: string;
  emoji: string;
}

export const GAMES_SEO_LIST: GameSeoInfo[] = [
  {
    slug: "ma-soi",
    gameType: "WEREWOLF",
    name: "Ma Sói",
    title: "Ma Sói Online – Chơi Ma Sói Cùng Bạn Bè | Vuiga",
    description: "Chơi Ma Sói online miễn phí cùng bạn bè trên Vuiga. Tạo phòng chơi ngay trên trình duyệt với các vai trò Dân Làng, Tiên Tri, Bảo Vệ, Sói tinh xảo.",
    tagline: "Đấu trí cân não, tìm ra kẻ ẩn mình dưới ánh trăng",
    intro: "Ma Sói (Werewolf) là một trong những board game nhập vai, ẩn vai trò kinh đoán nhất thế giới. Tại Vuiga, chúng tôi tái hiện lại không khí bí ẩn của ngôi làng ma sói bằng hệ thống chơi trực tuyến mượt mà, hỗ trợ realtime chat và giao diện tối ưu cho cả máy tính lẫn điện thoại.",
    playerCount: "6 đến 12 người chơi (thiếu người có bot vào thay)",
    rules: [
      "Mỗi ván có 6 đến 12 người, chia làm hai phe: bầy Ma Sói, và phe Dân Làng gồm Tiên Tri, Bảo Vệ và Dân Làng. Càng đông người càng nhiều Sói.",
      "Ma Sói ẩn mình vào ban ngày. Mỗi đêm, bầy Sói bí mật đánh dấu một người, và đêm sau người đó bị giết nếu không được Bảo Vệ che.",
      "Phe Dân Làng sử dụng suy luận và thông tin từ các chức năng đặc biệt để tìm ra và biểu quyết treo cổ Ma Sói vào ban ngày.",
      "Trò chơi kết thúc khi toàn bộ Ma Sói bị tiêu diệt (Dân Làng thắng), hoặc số lượng Ma Sói bằng số lượng người dân còn sống (Ma Sói thắng)."
    ],
    roles: [
      { name: "Ma Sói", description: "Mỗi đêm cùng bầy đánh dấu một người, đêm sau người đó bị giết. Ban đêm bầy Sói nhắn riêng được với nhau." },
      { name: "Dân Làng", description: "Không có chức năng đặc biệt ban đêm, thảo luận và bỏ phiếu tìm Sói vào ban ngày." },
      { name: "Tiên Tri", description: "Mỗi đêm có thể soi vai trò của một người chơi bất kỳ để biết họ là Dân hay Sói." },
      { name: "Bảo Vệ", description: "Mỗi đêm chọn bảo vệ một người khỏi sự tấn công của Sói (không được bảo vệ một người 2 đêm liên tiếp)." }
    ],
    howToPlay: [
      "Bước 1: Bấm nút 'Tạo phòng mời bạn' trên trang này, không cần đăng ký tài khoản.",
      "Bước 2: Gửi link mời cho bạn bè, bạn của bạn bấm vào link là vào thẳng phòng.",
      "Bước 3: Chủ phòng chọn số người, thời gian thảo luận rồi bắt đầu. Chỗ trống sẽ có bot vào thay."
    ],
    faqs: [
      { q: "Chơi Ma Sói online trên Vuiga có cần tải app không?", a: "Không, Vuiga chạy hoàn toàn trên trình duyệt web (Safari, Chrome, Edge, Firefox), bạn chỉ cần vào link và chơi ngay." },
      { q: "Số lượng người chơi tối thiểu là bao nhiêu?", a: "Mỗi ván có 6 đến 12 người chơi. Bạn có thể chơi một mình, phần còn thiếu sẽ do bot vào thay và luôn được ghi rõ là bot." },
      { q: "Có mất phí khi tạo phòng chơi cùng bạn bè không?", a: "Hoàn toàn miễn phí! Bạn có thể tạo phòng chơi không giới hạn số trận." }
    ],
    anchorText: "Chơi Ma Sói Online",
    emoji: "🐺"
  },
  {
    slug: "caro",
    gameType: "CARO",
    name: "Cờ Caro",
    title: "Cờ Caro Online – Chơi Cờ Caro Cùng Bạn Bè | Vuiga",
    description: "Chơi Cờ Caro (Gomoku) online đấu trí đỉnh cao cùng bạn bè hoặc đấu Bot. Giao diện tối giản, chuyển động tactile mượt mà trên Vuiga.",
    tagline: "Nối tiếp 5 quân cờ để giành chiến thắng vinh quang",
    intro: "Cờ Caro là trò chơi dân gian vô cùng quen thuộc với học sinh, sinh viên Việt Nam. Trên Vuiga, cờ Caro được nâng cấp với đồ họa hiện đại, hiệu ứng âm thanh sống động và hệ thống tính điểm ELO xếp hạng chuyên nghiệp.",
    playerCount: "2 người chơi (Đấu tay đôi)",
    rules: [
      "Mỗi người chơi chọn quân cờ X hoặc O và thay phiên nhau điền vào ô trống trên bàn cờ.",
      "Mục tiêu là tạo thành một hàng liên tục gồm đúng hoặc hơn 5 quân cờ của mình (ngang, dọc hoặc chéo).",
      "Ở chế độ cờ Caro tiêu chuẩn, luật chặn hai đầu vẫn được tính thắng giúp trận đấu cởi mở và kịch tính."
    ],
    howToPlay: [
      "Bước 1: Bấm nút 'Chơi Cờ Caro ngay' để vào phòng chờ.",
      "Bước 2: Chọn Đấu với Bot (Offline) để luyện tập hoặc Xếp hạng để tìm đối thủ trực tuyến.",
      "Bước 3: Bạn cũng có thể tạo mã phòng để gửi cho bạn bè chơi cùng."
    ],
    faqs: [
      { q: "Bàn cờ Caro trên Vuiga kích thước bao nhiêu?", a: "Vuiga sử dụng kích thước bàn cờ tiêu chuẩn rộng rãi giúp bạn thoải mái triển khai các thế cờ tấn công và phòng thủ." },
      { q: "Hệ thống xếp hạng cờ Caro hoạt động thế nào?", a: "Bạn sẽ bắt đầu với 1000 điểm ELO. Thắng trận xếp hạng sẽ được cộng điểm, thua trận sẽ bị trừ điểm để phân cấp trình độ." }
    ],
    anchorText: "Chơi Cờ Caro Online",
    emoji: "❌"
  },
  {
    slug: "gomoku",
    gameType: "CARO",
    name: "Gomoku",
    title: "Gomoku Online – Đấu Trí Gomoku Xếp Hạng Chuyên Nghiệp | Vuiga",
    description: "Chơi Gomoku online theo luật Renju quốc tế cực kỳ chuyên nghiệp. Đấu trí cùng các kỳ thủ hàng đầu và leo hạng ELO tại Vuiga.",
    tagline: "Trận chiến 5 quân cờ kinh điển theo tiêu chuẩn quốc tế",
    intro: "Gomoku là phiên bản quốc tế của Cờ Caro. Với các kỳ thủ chuyên nghiệp, Gomoku đi kèm luật chặn hai đầu hoặc luật Renju nghiêm ngặt để đảm bảo tính cân bằng tuyệt đối giữa quân đi trước và quân đi sau.",
    playerCount: "2 người chơi (Đấu tay đôi)",
    rules: [
      "Người chơi luân phiên đặt quân đen (đi trước) và trắng (đi sau) trên bàn cờ giao điểm.",
      "Ai xếp được 5 quân liên tiếp trước tiên sẽ giành chiến thắng.",
      "Khi điểm ELO của bạn đạt từ 1200 trở lên, hệ thống sẽ kích hoạt luật Renju quốc tế (cấm các nước đi 3-3, 4-4 hoặc tạo hàng dài hơn 5 quân cho bên đen đi trước)."
    ],
    howToPlay: [
      "Bước 1: Chọn 'Chơi Gomoku ngay' để khởi động game.",
      "Bước 2: Chọn chế độ 'Xếp hạng' để ghép cặp ngẫu nhiên với các kỳ thủ cùng trình độ ELO.",
      "Bước 3: Thắng trận để thăng cấp từ quả trứng lên phượng hoàng lửa."
    ],
    faqs: [
      { q: "Gomoku trên Vuiga có khác gì so với cờ Caro thông thường?", a: "Về cơ bản cách chơi giống nhau, nhưng Gomoku áp dụng luật Renju quốc tế (cấm nước đi lợi thế cho quân đi trước) ở các trận đấu cấp cao từ 1200 ELO trở lên." }
    ],
    anchorText: "Chơi Gomoku Online",
    emoji: "⚫"
  },
  {
    slug: "battleship",
    gameType: "BATTLESHIP",
    name: "Battleship",
    title: "Battleship Online – Game Bắn Tàu Chiến Chiến Thuật | Vuiga",
    description: "Chơi Battleship (Bắn Tàu) online kịch tính cùng bạn bè. Bày binh bố trận hạm đội tàu chiến của bạn và oanh tạc căn cứ đối phương trên Vuiga.",
    tagline: "Dàn trận hạm đội và bắn hạ mọi tàu chiến đối phương",
    intro: "Battleship (Bắn Tàu) là tựa game chiến thuật dự đoán tọa độ kinh điển. Bạn sẽ đóng vai trò đô đốc hải quân, sắp xếp các tàu chiến bí mật trên bản đồ lưới và tìm cách bắn hạ toàn bộ hạm đội của đối phương trước khi chúng làm điều tương tự với bạn.",
    playerCount: "2 người chơi (Hải chiến đối kháng)",
    rules: [
      "Mỗi người chơi có một hạm đội gồm 5 chiếc tàu có kích thước khác nhau (từ 2 đến 5 ô).",
      "Xếp các tàu nằm ngang hoặc nằm dọc trên bảng lưới 10x10 bảo mật của mình.",
      "Hai bên luân phiên chọn một tọa độ bắn trên lưới của đối phương. Nếu trúng sẽ được đánh dấu đỏ và có cơ hội bắn tiếp, nếu trượt hiển thị màu xám.",
      "Người bắn chìm tất cả 5 tàu của đối thủ trước sẽ thắng cuộc."
    ],
    howToPlay: [
      "Bước 1: Bấm 'Chơi Battleship ngay' để vào phòng dàn trận hải chiến.",
      "Bước 2: Kéo thả các tàu chiến vào vị trí chiến lược của bạn.",
      "Bước 3: Bấm tìm trận trực tuyến hoặc mời bạn bè đấu giao hữu."
    ],
    faqs: [
      { q: "Tôi có thể thay đổi vị trí tàu sau khi trận đấu bắt đầu không?", a: "Không, vị trí tàu phải được cố định ở giai đoạn dàn trận trước khi khai hỏa." },
      { q: "Chơi Battleship online trên Vuiga có tính năng chat không?", a: "Có, hệ thống tích hợp chatbox realtime giúp bạn đàm thoại và chọc tức đối thủ trong suốt trận đấu." }
    ],
    anchorText: "Chơi Battleship Online",
    emoji: "🚢"
  },
  {
    slug: "tic-tac-toe",
    gameType: "TIC_TAC_TOE",
    name: "Tic Tac Toe",
    title: "Tic Tac Toe Online – Chơi Cờ Ca-rô 3x3 Giải Trí | Vuiga",
    description: "Chơi Tic Tac Toe (Cờ Caro 3x3) online siêu tốc cùng bạn bè hoặc Bot thông minh. Giải trí nhanh chóng, giao diện retro tuyệt đẹp trên Vuiga.",
    tagline: "Đấu trí siêu tốc trên bàn cờ 3x3 huyền thoại",
    intro: "Tic Tac Toe là trò chơi đơn giản và nhanh gọn nhất thế giới trên bàn cờ 3x3. Đây là cách tuyệt vời để giải trí nhanh với bạn bè hoặc thử thách trí tuệ với bot ở mức độ khó cực đại.",
    playerCount: "2 người chơi",
    rules: [
      "Bàn cờ gồm 9 ô vuông kích thước 3x3.",
      "Một người chơi đi quân X, người còn lại đi quân O.",
      "Ai tạo được một đường thẳng gồm 3 quân liên tiếp (ngang, dọc hoặc chéo) trước tiên sẽ chiến thắng.",
      "Nếu bàn cờ đã đầy mà chưa bên nào đạt được 3 quân thẳng hàng, trận đấu kết thúc với kết quả hòa."
    ],
    howToPlay: [
      "Bước 1: Bấm 'Chơi Tic Tac Toe ngay' để bắt đầu đấu cờ.",
      "Bước 2: Chọn đấu với Bot (Dễ hoặc Khó) hoặc tạo phòng chơi nhanh cùng bạn bè."
    ],
    faqs: [
      { q: "Luôn chơi Tic Tac Toe hòa thì làm thế nào?", a: "Tic Tac Toe có chiến thuật tối ưu dẫn đến kết quả hòa nếu cả hai bên chơi hoàn hảo. Hãy thử thách với các cấp độ Bot khó nhất của Vuiga xem bạn có thể tìm ra kẽ hở nào không nhé!" }
    ],
    anchorText: "Chơi Tic Tac Toe Online",
    emoji: "📐"
  },
  {
    slug: "bau-cua",
    gameType: "BAU_CUA",
    name: "Bầu Cua",
    title: "Bầu Cua Tôm Cá Online – Lắc Bầu Cua Vui Vẻ | Vuiga",
    description: "Lắc Bầu Cua Tôm Cá online vui vẻ cùng bạn bè trực tuyến tại Vuiga. Đồ họa Tết sinh động, hệ thống cược xu hồi hộp từng giây.",
    tagline: "Thử vận may với các linh vật bầu cua tôm cá quen thuộc",
    intro: "Bầu Cua Tôm Cá (hay Bầu Cua Cọp Cá) là trò chơi giải trí dân gian cực kỳ phổ biến vào các dịp lễ Tết tại Việt Nam. Vuiga đem đến phiên bản lắc bầu cua trực tuyến hiện đại, kết nối người chơi khắp mọi miền đất nước.",
    playerCount: "Không giới hạn số lượng người chơi",
    rules: [
      "Bàn cược gồm 6 linh vật: Bầu, Cua, Tôm, Cá, Gà, Nai.",
      "Người chơi đặt cược số lượng xu mong muốn vào một hoặc nhiều linh vật.",
      "Hệ thống lắc 3 viên xúc xắc bầu cua. Kết quả hiển thị linh vật nào thì người đặt cược linh vật đó sẽ nhận lại số xu tương ứng nhân với số lần xuất hiện của linh vật."
    ],
    howToPlay: [
      "Bước 1: Bấm 'Chơi Bầu Cua ngay' để tham gia bàn lắc bầu cua.",
      "Bước 2: Kéo thả xu cược vào các ô linh vật bạn tin là sẽ ra.",
      "Bước 3: Chờ đĩa mở ra và nhận thưởng xu."
    ],
    faqs: [
      { q: "Trò chơi Bầu Cua trên Vuiga có công bằng không?", a: "Hoàn toàn công bằng và ngẫu nhiên. Kết quả lắc xúc xắc được xử lý hoàn toàn minh bạch từ hệ thống server." }
    ],
    anchorText: "Chơi Bầu Cua Online",
    emoji: "🎲"
  },
  {
    slug: "o-an-quan",
    gameType: "O_AN_QUAN",
    name: "Ô Ăn Quan",
    title: "Ô Ăn Quan Online – Trò Chơi Dân Gian Đầy Chiến Thuật | Vuiga",
    description: "Chơi Ô Ăn Quan online - game tính toán và phân phối quân cờ dân gian Việt Nam. Trải nghiệm chiến thuật đỉnh cao đấu trí cùng kỳ thủ khác trên Vuiga.",
    tagline: "Tính toán từng nước đi, thu phục dân quan đối phương",
    intro: "Ô Ăn Quan là trò chơi trí tuệ dân gian đỉnh cao của Việt Nam, đòi hỏi tư duy tính toán logic, phân bổ quân cờ khéo léo để giành được nhiều điểm hơn đối thủ.",
    playerCount: "2 người chơi",
    rules: [
      "Bàn chơi gồm 10 ô dân (mỗi bên 5 ô) và 2 ô quan lớn ở hai đầu.",
      "Người chơi bốc quân từ một ô dân của mình và rải lần lượt từng quân vào các ô tiếp theo theo chiều kim đồng hồ hoặc ngược lại.",
      "Ăn quân khi gặp một ô trống tiếp sau đó là một ô có quân. Ăn liên tiếp nếu tiếp tục gặp ô trống và ô có quân.",
      "Trò chơi kết thúc khi cả hai ô quan đều bị ăn hết."
    ],
    howToPlay: [
      "Bước 1: Bấm 'Chơi Ô Ăn Quan ngay' để vào bàn đấu.",
      "Bước 2: Chọn một ô dân của bạn, chọn hướng rải quân (trái hoặc phải).",
      "Bước 3: Tính toán chuỗi rải quân để tạo ra nước ăn quân tối ưu nhất."
    ],
    faqs: [
      { q: "Làm thế nào để thắng trong Ô Ăn Quan?", a: "Bạn thắng khi tổng số quân dân và quan quy đổi thành điểm của bạn lớn hơn đối phương khi ván đấu kết thúc." }
    ],
    anchorText: "Chơi Ô Ăn Quan Online",
    emoji: "🏺"
  },
  {
    slug: "bai-ga",
    gameType: "BAI_GA",
    name: "Gà Chiến",
    title: "Gà Chiến Online – Game Thẻ Gà Chiến Chiến Thuật 1v1 | Vuiga",
    description: "Chơi Gà Chiến online miễn phí cùng bạn bè hoặc Bot. Game thẻ bài chiến thuật lấy cảm hứng từ Yu-Gi-Oh nhưng đơn giản và vui nhộn hơn tại Vuiga.",
    tagline: "Lập quốc cho bầy gà, đánh bài hack não 1v1",
    intro: "Gà Chiến là một card game chiến thuật 1v1 độc đáo, lấy cảm hứng từ Yu-Gi-Oh với nhịp độ nhanh. Bạn sẽ triệu hồi những chú Gà dũng mãnh, trang bị vũ khí tối tân, đặt bẫy úp sập và biến đổi Không gian chiến trường để giành chiến thắng.",
    playerCount: "1 - 2 người chơi (Đấu tay đôi)",
    rules: [
      "Mỗi người chơi bắt đầu với 20 HP. Triệu hồi Gà chính để tấn công đối thủ và làm lá chắn bảo vệ HP.",
      "Bắt buộc dùng bài phép Cổng Không Gian để biến đổi giữa 3 Không gian: Đồng Cỏ, Hầm Ngục, Thiên Đường.",
      "Gà phụ thuộc không gian sẽ bị mất kỹ năng khi ở sai Không gian, còn Gà độc quyền chỉ được triệu hồi tại đúng Không gian đó.",
      "Trang bị tối đa 1 Vũ khí + 2 Trang bị để cường hóa Gà. Đặt tối đa 2 Bẫy ẩn để phản ứng với hành động của đối phương.",
      "Quy tắc lượt đi: Thẻ 🟢 cho phép tiếp tục hành động, thẻ 🔴 kết thúc lượt ngay lập tức."
    ],
    howToPlay: [
      "Bước 1: Bấm nút 'Chơi Gà Chiến ngay' để chọn chế độ đấu Bot (Dễ/Khó) hoặc Đấu cục bộ (Local).",
      "Bước 2: Lựa chọn 2 Không gian để hệ thống tạo Deck 30 lá bài tự động.",
      "Bước 3: Triệu hồi Gà lên sân, trang bị vũ khí, úp bẫy và sử dụng phép cổng để thay đổi thuộc tính bàn đấu, tấn công làm giảm HP đối phương về 0."
    ],
    faqs: [
      { q: "Có những Không gian nào trong game?", a: "Game có 3 Không gian: Đồng Cỏ (🌳 phòng thủ & hồi phục), Hầm Ngục (🕳️ chiến đấu & sát thương lớn), Thiên Đường (☁️ hiệu ứng đặc biệt & hồi sinh)." },
      { q: "Thay Gà có được giữ lại trang bị không?", a: "Khi thay Gà bằng bài phép Thay Gà, bạn được chọn đúng 1 món Trang bị hoặc Vũ khí để giữ lại trên tay, các món khác sẽ bị hủy vào Mộ." },
      { q: "Khi hết bài trong bộ bài (Deck) sẽ ra sao?", a: "Trong đấu Rank, hết bài sẽ xử thua ngay lập tức. Trong đấu Bot/Bạn bè, bạn có thể chọn xáo bài mới từ Mộ hoặc thua ngay (Bot dễ tự động xáo, Bot khó xử thua)." }
    ],
    anchorText: "Chơi Gà Chiến Online",
    emoji: "🐔"
  }
];

export function getGameSeoBySlug(slug: string): GameSeoInfo | undefined {
  return GAMES_SEO_LIST.find(g => g.slug === slug);
}
