// Chép code dùng chung từ ../Share vào ui/share để ui build được độc lập (vd trên Vercel, repo chỉ có ui).
// Chạy tự động trước `npm run dev` / `npm run build`. Không có ../Share (máy build) thì giữ nguyên bản đã commit.
// Sửa code dùng chung ở ../Share, đừng sửa trực tiếp ui/share.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

const source = fileURLToPath(new URL("../../Share/", import.meta.url));
const target = fileURLToPath(new URL("../share/", import.meta.url));
const isCode = (name) => /\.(js|ts)$/.test(name);

if (!existsSync(source)) {
  console.log("[sync-share] Không có ../Share, dùng ui/share sẵn có");
  process.exit(0);
}

mkdirSync(target, { recursive: true });
for (const name of readdirSync(target)) if (isCode(name)) rmSync(target + name);
const files = readdirSync(source).filter(isCode);
for (const name of files) cpSync(source + name, target + name);
console.log(`[sync-share] Đã chép ${files.length} file từ ../Share`);
