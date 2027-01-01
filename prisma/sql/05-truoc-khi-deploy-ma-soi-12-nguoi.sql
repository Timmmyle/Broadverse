-- Chạy trong Supabase SQL Editor TRƯỚC khi đưa bản Ma Sói 6-12 người lên web.
-- Chỉ thêm một cột trống, không sửa dữ liệu cũ. Chạy lại nhiều lần được, bản web cũ vẫn chạy bình thường.
ALTER TABLE "GameRoom" ADD COLUMN IF NOT EXISTS "extraPlayerIds" TEXT[] NOT NULL DEFAULT '{}';
CREATE INDEX IF NOT EXISTS "GameRoom_extraPlayerIds_idx" ON "GameRoom" USING GIN ("extraPlayerIds");

-- Kiểm tra: phải thấy 1 dòng extraPlayerIds.
SELECT column_name, data_type FROM information_schema.columns
WHERE table_name = 'GameRoom' AND column_name = 'extraPlayerIds';
