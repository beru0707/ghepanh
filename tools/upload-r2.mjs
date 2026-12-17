/* Đẩy thư mục skins-out (full/ và thumb/) lên bucket Cloudflare R2 qua S3 API.
   Bỏ qua file đã có trên bucket (cùng kích thước) nên chạy lại rất nhanh.

   Biến môi trường bắt buộc:
       R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET
*/

import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { S3Client, PutObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";

const need = ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"];
const missing = need.filter(k => !process.env[k]);
if(missing.length){
    console.error("Thiếu biến môi trường: " + missing.join(", "));
    process.exit(1);
}

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(here, process.env.OUT_DIR || "../skins-out");

const s3 = new S3Client({
    region: "auto",
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY
    }
});

async function* walk(dir){
    for(const e of await readdir(dir, { withFileTypes: true })){
        const p = path.join(dir, e.name);
        if(e.isDirectory()) yield* walk(p);
        else yield p;
    }
}

let uploaded = 0, skipped = 0;

for await (const file of walk(OUT)){

    const key = path.relative(OUT, file).split(path.sep).join("/");

    if(!/\.webp$/i.test(key)) continue;   // chỉ đẩy ảnh; skins.json nằm trong repo

    const size = (await stat(file)).size;

    try{
        const head = await s3.send(new HeadObjectCommand({ Bucket: process.env.R2_BUCKET, Key: key }));
        if(head.ContentLength === size){ skipped++; continue; }
    }catch{ /* chưa có -> upload */ }

    await s3.send(new PutObjectCommand({
        Bucket: process.env.R2_BUCKET,
        Key: key,
        Body: await readFile(file),
        ContentType: "image/webp",
        CacheControl: "public, max-age=31536000, immutable"
    }));

    uploaded++;
    console.log("↑ " + key);
}

console.log(`\nXong: ${uploaded} file mới, ${skipped} file đã có.`);
