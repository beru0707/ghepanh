/* Quét thư mục ảnh gốc -> tạo ảnh WebP (bản lớn + thumbnail) và skins.json

   Cấu trúc thư mục nguồn (mặc định ../skins-src):
       skins-src/<Tên tướng>/<Tên skin>.(jpg|png|webp)
   Ví dụ: skins-src/Hayate/Bạch lang.jpg

   Biến môi trường:
       R2_PUBLIC_URL   địa chỉ công khai của bucket (bắt buộc để skins.json chạy được)
       SRC_DIR         thư mục nguồn      (mặc định ../skins-src)
       OUT_DIR         thư mục kết quả    (mặc định ../skins-out)
*/

import { readdir, mkdir, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(here, process.env.SRC_DIR || "../skins-src");
const OUT = path.resolve(here, process.env.OUT_DIR || "../skins-out");
const BASE_URL = (process.env.R2_PUBLIC_URL || "").replace(/\/+$/, "");

const FULL_WIDTH = 800;
const THUMB_WIDTH = 240;
const EXTS = new Set([".jpg", ".jpeg", ".png", ".webp"]);
const IGNORED_NAME = /^\s*(\d{1,3}\s*_\s*)?(screenshot|screen shot|ảnh chụp màn hình)/i;

const slug = text =>
    text.normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d").replace(/Đ/g, "d")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "skin";

async function exists(p){
    try{ await stat(p); return true; }catch{ return false; }
}

if(!(await exists(SRC))){
    console.error("Không thấy thư mục nguồn: " + SRC);
    process.exit(1);
}

const skins = [];
const usedPaths = new Set();

const heroDirs = (await readdir(SRC, { withFileTypes: true }))
    .filter(d => d.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));

for(const heroDir of heroDirs){

    const hero = heroDir.name;
    const files = (await readdir(path.join(SRC, hero)))
        .filter(f => EXTS.has(path.extname(f).toLowerCase()) && !IGNORED_NAME.test(f))
        .sort((a, b) => a.localeCompare(b, "vi"));

    for(const file of files){

        const name = path.basename(file, path.extname(file));

        let rel = slug(hero) + "/" + slug(name);
        for(let n = 2; usedPaths.has(rel); n++) rel = slug(hero) + "/" + slug(name) + "-" + n;
        usedPaths.add(rel);

        const input = path.join(SRC, hero, file);
        const fullPath = path.join(OUT, "full", rel + ".webp");
        const thumbPath = path.join(OUT, "thumb", rel + ".webp");

        await mkdir(path.dirname(fullPath), { recursive: true });
        await mkdir(path.dirname(thumbPath), { recursive: true });

        const src = sharp(input).rotate();

        await src.clone()
            .resize({ width: FULL_WIDTH, withoutEnlargement: true })
            .webp({ quality: 85 })
            .toFile(fullPath);

        await src.clone()
            .resize({ width: THUMB_WIDTH, withoutEnlargement: true })
            .webp({ quality: 75 })
            .toFile(thumbPath);

        skins.push({
            hero,
            name,
            thumb: "thumb/" + rel + ".webp",
            image: "full/" + rel + ".webp"
        });

        console.log("✔ " + hero + " / " + name);
    }
}

const manifest = { baseUrl: BASE_URL, skins };

await mkdir(OUT, { recursive: true });
await writeFile(path.join(OUT, "skins.json"), JSON.stringify(manifest, null, 2) + "\n");

const repoManifest = path.resolve(here, "../skins.json");
await writeFile(repoManifest, JSON.stringify(manifest, null, 4) + "\n");

console.log("\nXong: " + skins.length + " skin -> " + OUT);
console.log("Đã ghi " + repoManifest);
if(!BASE_URL) console.warn("⚠ R2_PUBLIC_URL trống: skins.json chưa có baseUrl, ảnh sẽ không tải được từ R2.");
