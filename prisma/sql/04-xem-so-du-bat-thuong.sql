-- CHỈ XEM, không sửa gì. Chạy trong Supabase SQL Editor lúc nào cũng được.
-- "toi_da_hop_le" là số Trứng cao nhất một người có thể nhận từ quà và nhiệm vụ, nếu không mua gì.
-- Tiền thắng cược không nằm trong đó, nên có tên ở đây CHƯA chắc là gian lận. Hãy xem thêm số trận và ngày tạo.
WITH matches AS (
  SELECT p.id, count(*) AS so_tran, count(*) FILTER (WHERE m."winnerId" = p.id) AS so_thang
  FROM "User" p JOIN "MatchHistory" m ON p.id IN (m."playerXId", m."playerOId")
  GROUP BY p.id
), limits AS (
  SELECT u.*, COALESCE(m.so_tran, 0) AS so_tran, COALESCE(m.so_thang, 0) AS so_thang,
    100                                                        -- tài khoản mới
    + 400                                                      -- chuyển từ khách (bản cũ nhận được 2 lần)
    + CASE WHEN u."claimedDiscordReward" THEN 200 ELSE 0 END
    + CASE WHEN u."referredBy" IS NOT NULL THEN 200 ELSE 0 END
    + 200 * u."claimedReferralsCount"
    + 100                                                      -- bài học Renju
    + 6250                                                     -- mọi thành tựu cộng lại
    + (CURRENT_DATE - u."createdAt"::date + 1) * 185           -- điểm danh Premium (100) + nhiệm vụ (85) mỗi ngày
    AS toi_da_hop_le
  FROM "User" u LEFT JOIN matches m ON m.id = u.id
  WHERE u.id <> 'bot'
)
SELECT username, id, coins AS so_trung, toi_da_hop_le, coins - toi_da_hop_le AS vuot,
       so_tran, so_thang, "isGuest" AS la_khach, "isPremium" AS premium,
       "createdAt"::date AS ngay_tao, "lastActiveAt"::date AS hoat_dong_cuoi,
       CASE WHEN coins < 0 THEN 'Số dư âm'
            WHEN coins > toi_da_hop_le THEN 'Vượt mức tối đa'
            ELSE 'Nhiều Trứng nhưng không có trận nào' END AS ly_do
FROM limits
WHERE coins < 0 OR coins > toi_da_hop_le OR (so_tran = 0 AND coins > 1000)
ORDER BY coins DESC
LIMIT 200;
