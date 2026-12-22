/* Upload ảnh skin lên Cloudinary và cập nhật ../skins.json

   Cấu trúc thư mục nguồn (mặc định ../skins-src):
       skins-src/<Tên tướng>/<Tên skin>.(jpg|png|webp)
   Đặt tên file "01_<Tên skin>.jpg": số ở đầu (01, 02, ...) là thứ tự hiển thị mặc định,
   phần sau dấu "_" là tên skin. File không có số sẽ xếp sau các skin có số.

   Một skin được nhận diện bằng cặp (tên tướng, tên skin) KHÔNG tính số thứ tự.
   => Đổi số (01_ -> 03_) chỉ cập nhật thứ tự trong skins.json, KHÔNG upload ảnh mới.
   => Skin đã có trong skins.json luôn dùng lại đúng ảnh đã upload.
   => Đổi TÊN skin (ví dụ sửa chính tả) được coi là skin mới: ảnh mới được upload,
      skin cũ vẫn còn trong danh sách trừ khi dùng --sync.

   Biến môi trường:
       CLOUDINARY_URL   cloudinary://<api_key>:<api_secret>@<cloud_name>
                        (Cloudinary Console -> Settings -> API Keys -> "API environment variable")
   Tùy chọn môi trường:
       SRC_DIR          thư mục nguồn (mặc định ../skins-src)
       FOLDER           thư mục gốc trên Cloudinary (mặc định "skins")

   Cờ dòng lệnh:
       --dry            không upload, chỉ cập nhật skins.json
       --replace        bỏ qua skins.json cũ, tạo lại từ đầu (chỉ gồm ảnh trong skins-src)
       --sync           với mỗi tướng có thư mục trong skins-src: danh sách của tướng đó
                        lấy theo thư mục (skin không còn file nguồn sẽ bị bỏ khỏi skins.json).
                        Dùng khi thư mục của tướng chứa ĐỦ tất cả skin của tướng.
       --prune          liệt kê ảnh trên Cloudinary (trong thư mục FOLDER) mà skins.json
                        không còn dùng. Thêm --yes để thực sự xóa chúng.
       --rename-ids     đổi tên ID các ảnh cũ trên Cloudinary để bỏ số ở đầu
                        (02-than-tuong-am-nhac -> than-tuong-am-nhac), cập nhật skins.json.
                        Không upload lại ảnh, không dùng skins-src. Không có --yes thì chỉ xem trước.
                        Sau khi chạy xong phải commit + push skins.json ngay (URL cũ hết hiệu lực).
       --yes            xác nhận cho --prune và --rename-ids
*/

import { readdir, readFile, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { v2 as cloudinary } from "cloudinary";

const has = flag => process.argv.includes(flag);
const DRY = has("--dry");
const REPLACE = has("--replace");
const SYNC = has("--sync");
const PRUNE = has("--prune");
const YES = has("--yes");
const RENAME_IDS = has("--rename-ids");

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(here, process.env.SRC_DIR || "../skins-src");
const ROOT = (process.env.FOLDER || "skins").replace(/^\/+|\/+$/g, "");

const cfg = cloudinary.config();
const CLOUD = cfg.cloud_name || process.env.CLOUDINARY_CLOUD_NAME;
const HAS_KEYS = Boolean(cfg.api_key && cfg.api_secret);

if(!CLOUD){
    console.error("Thiếu CLOUDINARY_URL (hoặc CLOUDINARY_CLOUD_NAME khi chạy --dry).");
    process.exit(1);
}
if(!DRY && !HAS_KEYS){
    console.error("CLOUDINARY_URL phải có dạng cloudinary://<api_key>:<api_secret>@<cloud_name>");
    process.exit(1);
}
if(PRUNE && DRY){
    console.error("--prune cần kết nối Cloudinary, không dùng cùng --dry.");
    process.exit(1);
}
if(PRUNE && !HAS_KEYS){
    console.error("--prune cần CLOUDINARY_URL đầy đủ (api_key và api_secret).");
    process.exit(1);
}

if(!RENAME_IDS){
    try{ await stat(SRC); }catch{
        console.error("Không thấy thư mục nguồn: " + SRC);
        process.exit(1);
    }
}

const FULL_WIDTH = 800;       // ảnh upload đã thu nhỏ để tiết kiệm dung lượng lưu trữ
const THUMB = "c_limit,w_240,f_auto,q_auto";
const FULL = "f_auto,q_auto";
const EXTS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

// Ảnh chụp màn hình (Screenshot_2026...png) không phải skin: bỏ qua, không upload, không đưa vào skins.json
const IGNORED_NAME = /^\s*(\d{1,3}\s*_\s*)?(screenshot|screen shot|ảnh chụp màn hình)/i;
const NUM_PREFIX = /^(\d{1,3})\s*_\s*(.+)$/;

const slug = text =>
    text.normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d").replace(/Đ/g, "d")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "skin";

// Khóa nhận diện skin: không phân biệt hoa/thường, khoảng trắng thừa, kiểu gõ dấu (NFC/NFD)
const norm = s => String(s).normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
const keyOf = (hero, name) => norm(hero) + "|" + norm(name);

// "f_auto,q_auto/skins/liliana/02-than-tuong" -> "skins/liliana/02-than-tuong"
function publicIdFromUrl(url){
    const s = String(url || "");
    const i = s.indexOf(ROOT + "/");
    return i >= 0 ? s.slice(i) : null;
}

const baseUrl = `https://res.cloudinary.com/${CLOUD}/image/upload`;
const target = path.resolve(here, "../skins.json");

/* ---------- đọc skins.json hiện có ---------- */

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

// Dọn mục cũ: tên "01_ECHO" -> tên "ECHO" + sort 1
function normalizeEntry(s){
    const m = String(s.name).match(NUM_PREFIX);
    if(!m) return s;
    return { ...s, name: m[2].trim(), sort: s.sort !== undefined ? s.sort : Number(m[1]) };
}

// merged: key -> mục skin (giữ nguyên thứ tự xuất hiện); bỏ mục trùng (ưu tiên mục có số)
const merged = new Map();

let droppedShots = 0;

for(const raw of previous){
    if(IGNORED_NAME.test(String(raw.name))){ droppedShots++; continue; }
    const s = normalizeEntry(raw);
    const key = keyOf(s.hero, s.name);
    const cur = merged.get(key);
    if(!cur || (s.sort !== undefined && cur.sort === undefined)) merged.set(key, s);
}

const previousIds = new Map();   // key -> public id đã upload trước đó
const used = new Set();          // mọi public id đang dùng (tránh trùng khi đặt tên mới)

for(const [key, s] of merged){
    const id = publicIdFromUrl(s.image);
    if(id){ previousIds.set(key, id); used.add(id); }
}

/* ---------- đổi tên ID ảnh cũ: bỏ số ở đầu (--rename-ids) ---------- */

if(RENAME_IDS){

    console.log("=== Đổi tên ID ảnh cũ (bỏ số ở đầu) ===");

    const errText = err => (err && (err.message || (err.error && err.error.message))) || JSON.stringify(err);
    const plan = [];
    const targets = new Set();

    for(const entry of merged.values()){

        const from = publicIdFromUrl(entry.image);
        if(!from) continue;

        const cut = from.lastIndexOf("/");
        const dir = from.slice(0, cut);

        if(!/^\d+-/.test(from.slice(cut + 1))) continue;   // chỉ đổi ID còn dính số ở đầu

        const stem = dir + "/" + slug(entry.name);
        let to = stem;
        for(let n = 2; used.has(to) || targets.has(to); n++) to = stem + "-" + n;
        targets.add(to);

        plan.push({ entry, from, to });
    }

    console.log(`Cần đổi: ${plan.length} / ${merged.size} ảnh.`);
    plan.slice(0, 30).forEach(p => console.log(`  ${p.from}  ->  ${p.to}`));
    if(plan.length > 30) console.log(`  ... và ${plan.length - 30} ảnh nữa`);

    if(plan.length === 0) process.exit(0);

    if(!YES || DRY){
        console.log("\nChưa đổi gì. Nếu danh sách đúng thì chạy lại thêm --yes.");
        console.log("Nên chạy trước:  npm run cloudinary -- --prune --yes  (xóa ảnh thừa, tránh trùng tên đích).");
        process.exit(0);
    }

    let ok = 0, nameFail = 0;
    const skipped = [];

    const save = () => writeFile(target, JSON.stringify({ baseUrl, skins: [...merged.values()] }, null, 4) + "\n");

    for(const p of plan){

        try{
            await cloudinary.uploader.rename(p.from, p.to, {
                type: "upload", resource_type: "image", overwrite: false, invalidate: true
            });
        }catch(err){
            skipped.push(p);
            console.error(`✖ ${p.from} -> ${p.to}: ${errText(err)}`);
            continue;
        }

        // ID đã đổi trên Cloudinary -> ghi skins.json ngay để không bao giờ lệch
        p.entry.image = p.entry.image.replace(p.from, p.to);
        p.entry.thumb = p.entry.thumb.replace(p.from, p.to);
        await save();
        ok++;

        // Tài khoản "dynamic folder": tên hiển thị trong Media Library không tự đổi theo ID
        try{
            await cloudinary.api.update(p.to, { display_name: p.to.slice(p.to.lastIndexOf("/") + 1) });
        }catch{ nameFail++; }

        console.log(`✔ [${ok}/${plan.length}] ${p.to}`);
    }

    console.log(`\nĐã đổi ${ok} ảnh, bỏ qua ${skipped.length}.`);
    if(nameFail) console.log(`(${nameFail} ảnh đã đổi ID nhưng tên hiển thị trong Media Library chưa đổi theo; không ảnh hưởng hoạt động.)`);
    if(skipped.length) console.log("Ảnh bị bỏ qua giữ nguyên ID cũ (thường do đã có ảnh trùng tên đích: chạy --prune --yes rồi thử lại).");
    console.log("\n>>> BÂY GIỜ commit và push skins.json ngay, nếu không web sẽ trỏ tới ID cũ không còn tồn tại. <<<");
    process.exit(skipped.length ? 1 : 0);
}

/* ---------- gom danh sách file trong skins-src ---------- */

const jobs = [];
const seenKeys = new Map();      // key -> tên file đã nhận

const heroDirs = (await readdir(SRC, { withFileTypes: true }))
    .filter(d => d.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));

for(const dir of heroDirs){

    const files = (await readdir(path.join(SRC, dir.name)))
        .filter(f => EXTS.has(path.extname(f).toLowerCase()) && !IGNORED_NAME.test(f))
        .sort((a, b) => a.localeCompare(b, "vi"));

    for(const file of files){

        const base = path.basename(file, path.extname(file));
        const m = base.match(NUM_PREFIX);
        const sort = m ? Number(m[1]) : null;
        const name = (m ? m[2] : base).trim();
        const key = keyOf(dir.name, name);

        if(seenKeys.has(key)){
            console.warn(`⚠ Trùng skin "${dir.name} / ${name}": giữ "${seenKeys.get(key)}", bỏ qua "${file}".`);
            continue;
        }
        seenKeys.set(key, file);

        // Skin đã có trong skins.json: dùng lại đúng ảnh cũ (đổi số/thứ tự không upload lại)
        let publicId = previousIds.get(key);

        if(!publicId){
            const heroSlug = slug(dir.name);
            const stem = ROOT + "/" + heroSlug + "/" + slug(name);
            publicId = stem;
            for(let n = 2; used.has(publicId); n++) publicId = stem + "-" + n;
            used.add(publicId);
        }

        jobs.push({
            key,
            hero: dir.name,
            name,
            sort,
            input: path.join(SRC, dir.name, file),
            folder: publicId.slice(0, publicId.lastIndexOf("/")),
            publicId,
            reused: previousIds.has(key)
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

let done = 0, existing = 0, uploadedNew = 0;
const failed = [];

async function worker(queue){
    while(queue.length){
        const job = queue.shift();
        try{
            if(!DRY){
                const res = await uploadOne(job);
                if(res.existing) existing++; else uploadedNew++;
            }
            done++;
            console.log(`✔ [${done}/${jobs.length}] ${job.hero} / ${job.name}` + (job.sort !== null ? `  (số ${job.sort})` : ""));
        }catch(err){
            failed.push(job);
            console.error(`✖ ${job.hero} / ${job.name}: ${err && err.message ? err.message : err}`);
        }
    }
}

const queue = [...jobs];
await Promise.all([worker(queue), worker(queue), worker(queue)]);

/* ---------- cập nhật skins.json ---------- */

const failedSet = new Set(failed);

// File trong skins-src là bản mới nhất: ghi đè mục cùng (tướng, tên), kể cả số thứ tự
for(const j of jobs){
    if(failedSet.has(j)) continue;
    merged.set(j.key, {
        hero: j.hero,
        name: j.name,
        ...(j.sort !== null && { sort: j.sort }),
        thumb: THUMB + "/" + j.publicId,
        image: FULL + "/" + j.publicId
    });
}

// Skin có trong skins.json nhưng không còn file trong thư mục của tướng đó (đổi tên / đã xóa?)
const heroesInSrc = new Set(jobs.map(j => norm(j.hero)));
const jobKeys = new Set(jobs.map(j => j.key));
const stale = [...merged.entries()].filter(([key, s]) => heroesInSrc.has(norm(s.hero)) && !jobKeys.has(key));

if(stale.length){

    const byHero = new Map();
    for(const [, s] of stale) byHero.set(s.hero, [...(byHero.get(s.hero) || []), s.name]);

    if(SYNC){
        for(const [key] of stale) merged.delete(key);
        for(const [hero, names] of byHero) console.log(`🗑 --sync: bỏ khỏi skins.json (${hero}): ${names.join(", ")}`);
    }else{
        for(const [hero, names] of byHero){
            console.log(`ℹ ${hero}: ${names.length} skin trong skins.json không có file trong skins-src (giữ nguyên): ${names.slice(0, 6).join(", ")}${names.length > 6 ? ", ..." : ""}`);
        }
        console.log("  Nếu bạn đã ĐỔI TÊN skin thì thêm --sync để bỏ tên cũ (chỉ dùng khi thư mục của tướng có đủ skin).");
    }
}

const allSkins = [...merged.values()];

await writeFile(target, JSON.stringify({ baseUrl, skins: allSkins }, null, 4) + "\n");

if(droppedShots) console.log(`ℹ Đã loại ${droppedShots} mục "Screenshot" khỏi skins.json.`);

console.log(`\nXong: ${jobs.length} file lần này (${uploadedNew} ảnh mới, ${existing} đã có sẵn trên Cloudinary), ${failed.length} lỗi.`);
console.log(`Tổng trong skins.json: ${allSkins.length} skin.`);
console.log("Đã ghi " + target);
if(DRY) console.log("(chế độ --dry: chưa upload gì cả)");
if(failed.length) console.log("Chạy lại lệnh để thử upload các skin bị lỗi.");

/* ---------- dọn ảnh thừa trên Cloudinary ---------- */

if(PRUNE){

    console.log("\n=== Dọn ảnh thừa (--prune) ===");

    if(failed.length){
        console.error("Có skin upload lỗi, bỏ qua bước dọn để tránh xóa nhầm. Hãy chạy lại sau khi hết lỗi.");
        process.exit(1);
    }
    if(allSkins.length === 0){
        console.error("skins.json đang trống, bỏ qua bước dọn.");
        process.exit(1);
    }

    const referenced = new Set();
    for(const s of allSkins){
        for(const u of [s.image, s.thumb]){
            const id = publicIdFromUrl(u);
            if(id) referenced.add(id);
        }
    }

    const remote = [];
    let cursor;

    do{
        const page = await cloudinary.api.resources({
            type: "upload",
            resource_type: "image",
            prefix: ROOT + "/",
            max_results: 500,
            ...(cursor && { next_cursor: cursor })
        });
        for(const r of page.resources || []) remote.push(r.public_id);
        cursor = page.next_cursor;
    }while(cursor);

    // chỉ động tới ảnh nằm trong thư mục FOLDER, không bao giờ đụng ngoài đó
    const orphans = remote.filter(id => id.startsWith(ROOT + "/") && !referenced.has(id));

    console.log(`Trên Cloudinary (${ROOT}/): ${remote.length} ảnh; skins.json đang dùng ${referenced.size}; thừa: ${orphans.length}.`);

    if(orphans.length === 0){
        console.log("Không có ảnh thừa.");
    }else{
        orphans.slice(0, 50).forEach(id => console.log("  - " + id));
        if(orphans.length > 50) console.log(`  ... và ${orphans.length - 50} ảnh nữa`);

        if(!YES){
            console.log("\nChưa xóa gì. Kiểm tra danh sách trên, nếu đúng thì chạy lại thêm --yes để xóa.");
        }else{
            let removed = 0;
            for(let i = 0; i < orphans.length; i += 100){
                const batch = orphans.slice(i, i + 100);
                await cloudinary.api.delete_resources(batch, { type: "upload", resource_type: "image", invalidate: true });
                removed += batch.length;
            }
            console.log(`\nĐã xóa ${removed} ảnh thừa.`);
        }
    }
}
