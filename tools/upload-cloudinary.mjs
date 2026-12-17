/* Upload ảnh skin lên Cloudinary và sinh ../skins.json

   Cấu trúc thư mục nguồn (mặc định ../skins-src):
       skins-src/<Tên tướng>/<Tên skin>.(jpg|png|webp)

   Biến môi trường:
       CLOUDINARY_URL   cloudinary://<api_key>:<api_secret>@<cloud_name>
                        (Cloudinary Console -> Settings -> API Keys -> "API environment variable")
   Tùy chọn:
       SRC_DIR          thư mục nguồn (mặc định ../skins-src)
       FOLDER           thư mục gốc trên Cloudinary (mặc định "skins")

   Chạy thử không upload (chỉ sinh skins.json):  node upload-cloudinary.mjs --dry
   Chạy lại nhiều lần an toàn: ảnh đã có trên Cloudinary sẽ không bị upload lại.
*/

import { readdir, readFile, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { v2 as cloudinary } from "cloudinary";

const DRY = process.argv.includes("--dry");
const REPLACE = process.argv.includes("--replace");   // bỏ qua skins.json cũ, tạo lại từ đầu

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(here, process.env.SRC_DIR || "../skins-src");
const ROOT = (process.env.FOLDER || "skins").replace(/^\/+|\/+$/g, "");

const cfg = cloudinary.config();
const CLOUD = cfg.cloud_name || process.env.CLOUDINARY_CLOUD_NAME;

if(!CLOUD){
    console.error("Thiếu CLOUDINARY_URL (hoặc CLOUDINARY_CLOUD_NAME khi chạy --dry).");
    process.exit(1);
}
if(!DRY && !(cfg.api_key && cfg.api_secret)){
    console.error("CLOUDINARY_URL phải có dạng cloudinary://<api_key>:<api_secret>@<cloud_name>");
    process.exit(1);
}

try{ await stat(SRC); }catch{
    console.error("Không thấy thư mục nguồn: " + SRC);
    process.exit(1);
}

const FULL_WIDTH = 800;       // ảnh upload đã thu nhỏ để tiết kiệm dung lượng lưu trữ
const THUMB = "c_limit,w_240,f_auto,q_auto";
const FULL = "f_auto,q_auto";
const EXTS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

const slug = text =>
    text.normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d").replace(/Đ/g, "d")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "skin";

/* ---------- gom danh sách ---------- */

const jobs = [];
const used = new Set();

const heroDirs = (await readdir(SRC, { withFileTypes: true }))
    .filter(d => d.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));

for(const dir of heroDirs){

    const files = (await readdir(path.join(SRC, dir.name)))
        .filter(f => EXTS.has(path.extname(f).toLowerCase()))
        .sort((a, b) => a.localeCompare(b, "vi"));

    for(const file of files){

        const name = path.basename(file, path.extname(file));
        const heroSlug = slug(dir.name);

        let skinSlug = slug(name);
        for(let n = 2; used.has(heroSlug + "/" + skinSlug); n++) skinSlug = slug(name) + "-" + n;
        used.add(heroSlug + "/" + skinSlug);

        jobs.push({
            hero: dir.name,
            name,
            input: path.join(SRC, dir.name, file),
            folder: ROOT + "/" + heroSlug,
            publicId: ROOT + "/" + heroSlug + "/" + skinSlug
        });
    }
}

/* ---------- upload ---------- */

async function uploadOne(job){

    const buffer = await sharp(job.input)
        .rotate()
        .resize({ width: FULL_WIDTH, withoutEnlargement: true })
        .webp({ quality: 88 })
        .toBuffer();

    const send = extra => new Promise((resolve, reject) => {
        cloudinary.uploader.upload_stream(
            { public_id: job.publicId, overwrite: false, resource_type: "image", ...extra },
            (err, res) => err ? reject(err) : resolve(res)
        ).end(buffer);
    });

    try{
        // tài khoản dynamic folder mode: đặt ảnh vào thư mục tương ứng trong Media Library
        return await send({ asset_folder: job.folder });
    }catch(err){
        if(!/asset_folder/i.test(String(err && err.message))) throw err;
        return await send({});   // tài khoản fixed folder mode không nhận asset_folder
    }
}

let done = 0, existing = 0;
const failed = [];

async function worker(queue){
    while(queue.length){
        const job = queue.shift();
        try{
            if(!DRY){
                const res = await uploadOne(job);
                if(res.existing) existing++;
            }
            done++;
            console.log(`✔ [${done}/${jobs.length}] ${job.hero} / ${job.name}`);
        }catch(err){
            failed.push(job);
            console.error(`✖ ${job.hero} / ${job.name}: ${err && err.message ? err.message : err}`);
        }
    }
}

const queue = [...jobs];
await Promise.all([worker(queue), worker(queue), worker(queue)]);

/* ---------- skins.json (chỉ gồm các skin đã upload thành công) ---------- */

const failedSet = new Set(failed);

const skins = jobs
    .filter(j => !failedSet.has(j))
    .map(j => ({
        hero: j.hero,
        name: j.name,
        thumb: THUMB + "/" + j.publicId,
        image: FULL + "/" + j.publicId
    }));

const baseUrl = `https://res.cloudinary.com/${CLOUD}/image/upload`;
const target = path.resolve(here, "../skins.json");

/* Gộp với skins.json hiện có để chỉ cần bỏ skin MỚI vào skins-src
   (thêm --replace để tạo lại danh sách từ đầu, chỉ gồm ảnh đang có trong skins-src) */

let previous = [];

if(!REPLACE){
    try{
        const old = JSON.parse(await readFile(target, "utf8"));
        if(!Array.isArray(old) && old.baseUrl === baseUrl){
            previous = old.skins || [];
        }else if(old && !Array.isArray(old) && old.baseUrl){
            console.warn("⚠ skins.json cũ dùng cloud khác (" + old.baseUrl + "), không gộp.");
        }
    }catch{ /* chưa có skins.json */ }
}

const merged = new Map(previous.map(s => [s.hero + "|" + s.name, s]));
for(const s of skins) merged.set(s.hero + "|" + s.name, s);

const allSkins = [...merged.values()].sort((a, b) =>
    a.hero.localeCompare(b.hero, "vi") || a.name.localeCompare(b.name, "vi"));

const manifest = { baseUrl, skins: allSkins };

await writeFile(target, JSON.stringify(manifest, null, 4) + "\n");

console.log(`\nXong: ${skins.length} skin lần này (${existing} đã có sẵn trên Cloudinary), ${failed.length} lỗi.`);
console.log(`Tổng trong skins.json: ${allSkins.length} skin.`);
console.log("Đã ghi " + target);
if(DRY) console.log("(chế độ --dry: chưa upload gì cả)");
if(failed.length) console.log("Chạy lại lệnh để thử upload các skin bị lỗi.");
