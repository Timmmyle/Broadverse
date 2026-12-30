-- Chạy trong Supabase SQL Editor SAU khi code Đợt 1 đã lên web.
-- Chạy sớm hơn sẽ làm hỏng game online của bản cũ, vì bản cũ đọc thẳng bảng GameRoom.
--
-- Tác dụng: trình duyệt không còn đọc/ghi trực tiếp được bảng nào trong schema public.
-- Server dùng Prisma (tài khoản postgres, chủ bảng) và service_role nên không bị ảnh hưởng.
-- Không xóa dữ liệu hay policy nào.

-- 0. Xem hiện trạng trước (không bắt buộc): rowsecurity = false nghĩa là bảng đang mở.
SELECT tablename, tableowner, rowsecurity FROM pg_tables WHERE schemaname = 'public' ORDER BY 1;

BEGIN;

DO $$
DECLARE t RECORD;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t.tablename);
  END LOOP;

  -- Ngừng phát thay đổi của bảng qua Realtime. Broadcast và presence vẫn hoạt động.
  FOR t IN SELECT tablename FROM pg_publication_tables
           WHERE pubname = 'supabase_realtime' AND schemaname = 'public' LOOP
    EXECUTE format('ALTER PUBLICATION supabase_realtime DROP TABLE public.%I', t.tablename);
  END LOOP;
END $$;

-- Bảng tạo sau này cũng đóng mặc định
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;

COMMIT;

-- Kiểm tra: phải trả về 0 dòng.
SELECT table_name, grantee, privilege_type FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND grantee IN ('anon', 'authenticated');

-- Hoàn tác khẩn cấp cho một bảng (chỉ dùng khi phải quay về code cũ):
--   GRANT SELECT, UPDATE ON "GameRoom" TO authenticated;
--   ALTER TABLE "GameRoom" DISABLE ROW LEVEL SECURITY;
--   ALTER PUBLICATION supabase_realtime ADD TABLE "GameRoom";
