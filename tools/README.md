# Kho skin trên Cloudinary (không cần thẻ)

1. Cloudinary Console → **Settings** (bánh răng) → **API Keys** → copy **API environment variable**
   (dạng `cloudinary://<key>:<secret>@<cloud_name>`). Giữ bí mật, không commit, không gửi vào chat.
2. Bỏ ảnh gốc vào `skins-src/<Tên tướng>/01_<Tên skin>.jpg|png|webp`.
   Số ở đầu (`01`, `02`, ...) là thứ tự hiển thị mặc định của skin trong tướng đó; phần sau dấu `_` là tên skin.
   File không có số vẫn dùng được, chỉ xếp sau các skin có số.
3. Chạy trong thư mục `tools` (PowerShell):

       npm install
       $env:CLOUDINARY_URL="cloudinary://<key>:<secret>@<cloud_name>"
       npm run cloudinary

   Ảnh được thu nhỏ còn 800px (WebP), upload vào thư mục `skins/` trên Cloudinary, thumbnail
   tạo bằng URL (`w_240`). Script ghi `skins.json`; commit và push file đó là xong.
   Chạy lại nhiều lần an toàn (ảnh đã có sẽ bỏ qua). Thêm `-- --dry` để chỉ sinh `skins.json`.

   **Thêm skin mới:** chỉ cần bỏ skin mới vào `skins-src` rồi chạy lại. Script gộp với `skins.json`
   hiện có, nên không cần giữ ảnh cũ trên máy.

   **Đổi số thứ tự (01_ -> 03_):** đổi tên file rồi chạy lại. Chỉ thứ tự trong `skins.json` thay đổi,
   **không upload ảnh mới**, vì skin được nhận diện theo (tên tướng, tên skin), không tính số.
   Chỉ cần file của skin đó có trong `skins-src` (không cần có đủ cả tướng).

   **Đổi tên skin (sửa chính tả):** được coi là skin mới (ảnh mới được upload). Dùng thêm `-- --sync`
   để bỏ tên cũ khỏi `skins.json` (chỉ dùng khi thư mục của tướng đó chứa đủ tất cả skin của tướng).

   **Dọn ảnh thừa trên Cloudinary** (ảnh không còn trong `skins.json`, ví dụ bản trùng từ lần trước):

       npm run cloudinary -- --prune          (chỉ liệt kê, chưa xóa gì)
       npm run cloudinary -- --prune --yes    (xóa thật)

   Chỉ động tới thư mục `skins/` trên Cloudinary; `Shop acc`, `samples`... không bị đụng.

   **Bỏ số ở đầu tên ảnh trong Cloudinary** (ảnh cũ như `02-than-tuong-am-nhac` -> `than-tuong-am-nhac`):

       npm run cloudinary -- --prune --yes         (1. dọn ảnh thừa trước, tránh trùng tên đích)
       npm run cloudinary -- --rename-ids          (2. xem trước danh sách sẽ đổi)
       npm run cloudinary -- --rename-ids --yes    (3. đổi thật)

   Không upload lại ảnh, không cần thư mục `skins-src`. **Chạy xong phải commit + push `skins.json` ngay**
   (ID cũ không còn tồn tại, web chưa push sẽ bị mất ảnh trong lúc chờ). Ảnh nào đổi không được
   (thường do trùng tên đích) giữ nguyên ID cũ và vẫn hoạt động bình thường.

   Các cờ khác: `-- --dry` (không upload), `-- --replace` (tạo lại danh sách từ đầu).

---

# (Tùy chọn) Kho skin trên Cloudflare R2

Ảnh skin để trên R2, repo chỉ giữ `skins.json` (danh sách nhẹ).

## 1. Tạo bucket (làm một lần)

1. Cloudflare Dashboard → **R2 Object Storage** → **Create bucket** (ví dụ `ghepanh-skins`).
2. Vào bucket → **Settings** → **Public access** → bật **R2.dev subdomain** (hoặc gắn domain riêng).
   Copy địa chỉ dạng `https://pub-xxxxxxxx.r2.dev`.
3. Cũng ở **Settings** → **CORS policy** → dán nội dung `tools/r2-cors.json`
   (sửa `AllowedOrigins` cho đúng nơi bạn chạy tool). Thiếu bước này thì xuất ảnh bị lỗi canvas.
4. R2 → **Manage API tokens** → tạo token **Object Read & Write** cho bucket đó.
   Lưu lại Account ID, Access Key ID, Secret Access Key.

## 2. Chuẩn bị ảnh

Bỏ ảnh gốc vào `skins-src/<Tên tướng>/<Tên skin>.jpg|png|webp`:

    skins-src/Hayate/Bạch lang.jpg
    skins-src/Hayate/Bạch ảnh.png

## 3. Build và upload

    cd tools
    npm install

    export R2_PUBLIC_URL="https://pub-xxxxxxxx.r2.dev"
    export R2_ACCOUNT_ID="..."
    export R2_ACCESS_KEY_ID="..."
    export R2_SECRET_ACCESS_KEY="..."
    export R2_BUCKET="ghepanh-skins"

    npm run build     # tạo skins-out/ (WebP 800px + thumbnail 240px) và ghi ../skins.json
    npm run upload    # đẩy ảnh lên R2, bỏ qua file đã có

Sau đó commit `skins.json` và push. Thêm skin mới chỉ cần lặp lại bước 2–3.
Không commit `skins-src/`, `skins-out/`, `.env` (đã nằm trong `.gitignore`).
