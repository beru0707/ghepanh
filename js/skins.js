/* ===========================================
   SKIN PICKER - chọn skin có sẵn từ skins.json
   skins.json: [{ "hero": "...", "name": "...", "image": "đường dẫn hoặc URL" }]
=========================================== */

const skinPickerBtn = document.getElementById("skinPickerBtn");
const skinModal = document.getElementById("skinModal");
const skinModalCloseBtn = document.getElementById("skinModalCloseBtn");
const skinSearchInput = document.getElementById("skinSearchInput");
const skinResults = document.getElementById("skinResults");
const skinEmptyState = document.getElementById("skinEmptyState");
const skinEmptyText = document.getElementById("skinEmptyText");
const skinSelectedTray = document.getElementById("skinSelectedTray");
const skinSelectedTitle = document.getElementById("skinSelectedTitle");
const skinCancelBtn = document.getElementById("skinCancelBtn");
const skinAddBtn = document.getElementById("skinAddBtn");
const skinSortSelect = document.getElementById("skinSortSelect");
const skinClearBtn = document.getElementById("skinClearBtn");

let skinCatalog = null;          // null = chưa tải
let skinLoadError = false;
let skinSelected = [];           // các mục catalog đang được chọn (giữ thứ tự chọn)
const skinBrokenImages = new Set();
const skinHeroRank = new Map();
let skinAdding = false;


/* Bỏ dấu tiếng Việt + chữ thường để tìm "bach lang" ra "Bạch lang" */

function normalizeSkinText(text){

    return String(text || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/Đ/g, "d")
        .toLowerCase()
        .trim();

}

async function loadSkinCatalog(){

    if(skinCatalog) return skinCatalog;

    try{

        const res = await fetch("skins.json", { cache: "no-cache" });

        if(!res.ok) throw new Error("HTTP " + res.status);

        const data = await res.json();

        // Hỗ trợ cả dạng mảng cũ và dạng { baseUrl, skins: [...] }
        const list = Array.isArray(data) ? data : (data.skins || []);

        const base = (!Array.isArray(data) && data.baseUrl)
            ? String(data.baseUrl).replace(/\/+$/, "") + "/"
            : "";

        const resolveUrl = u => /^(https?:)?\/\//i.test(u) || u.startsWith("data:")
            ? u
            : base + String(u).replace(/^\/+/, "");

        // Chuẩn hóa: tên "01_ECHO" -> "ECHO" + số thứ tự 1; bỏ mục trùng (ưu tiên mục có số)
        const byKey = new Map();

        list
            .filter(s => s && s.hero && s.name && s.image)
            .filter(s => !/^\s*(\d{1,3}\s*_\s*)?(screenshot|screen shot|ảnh chụp màn hình)/i.test(String(s.name)))
            .forEach(s => {

                let name = String(s.name);

                let sort = (s.sort !== undefined && s.sort !== null && s.sort !== "" && Number.isFinite(Number(s.sort)))
                    ? Number(s.sort)
                    : null;

                const m = name.match(/^(\d{1,3})\s*_\s*(.+)$/);

                if(m){

                    name = m[2].trim();

                    if(sort === null) sort = Number(m[1]);

                }

                // Hậu tố phiên bản: "... v2", "...Thếv2" hoặc "...Thế2" -> base + ver (không có hậu tố: ver = 1)
                let base = name;
                let ver = 1;

                const vm = name.match(/^(.*\S)\s*[vV](\d+)$/u) || name.match(/^(.*\p{L})(\d+)$/u);

                if(vm){

                    base = vm[1].trim();
                    ver = Number(vm[2]);

                }

                const key = s.hero + "|" + name;

                const cur = byKey.get(key);

                if(cur && !(sort !== null && cur.sort === null)) return;

                byKey.set(key, {
                    hero: String(s.hero),
                    name,
                    sort,
                    base: normalizeSkinText(base),
                    ver,
                    image: resolveUrl(String(s.image)),
                    thumb: resolveUrl(String(s.thumb || s.image)),
                    key: normalizeSkinText(s.hero + " " + name)
                });

            });

        skinCatalog = [...byKey.values()].map((s, i) => ({ ...s, order: i }));

        // Thứ hạng của tướng theo lần xuất hiện đầu tiên trong skins.json
        skinHeroRank.clear();

        skinCatalog.forEach(sk => {

            if(!skinHeroRank.has(sk.hero)) skinHeroRank.set(sk.hero, sk.order);

        });

        skinLoadError = false;

    }catch(err){

        console.error(err);

        skinCatalog = [];

        skinLoadError = true;

    }

    return skinCatalog;

}

function skinIsSelected(skin){

    return skinSelected.includes(skin);

}

function setSkinEmpty(show, text){

    skinEmptyState.classList.toggle("hidden", !show);

    skinResults.classList.toggle("hidden", show);

    if(text) skinEmptyText.textContent = text;

}

const skinCollator = new Intl.Collator("vi");

/* Sắp xếp kết quả theo kiểu đang chọn. "default" giữ đúng thứ tự trong skins.json */

function sortSkins(list, tokens){

    const mode = skinSortSelect ? skinSortSelect.value : "default";

    const byOrder = (a, b) => a.order - b.order;

    const sorted = [...list];

    if(mode === "name-asc"){

        sorted.sort((a, b) => skinCollator.compare(a.name, b.name) || byOrder(a, b));

    }else if(mode === "name-desc"){

        sorted.sort((a, b) => skinCollator.compare(b.name, a.name) || byOrder(a, b));

    }else if(mode === "hero-asc"){

        sorted.sort((a, b) => skinCollator.compare(a.hero, b.hero) || byOrder(a, b));

    }else{

        // Mặc định: gom theo tướng; trong mỗi tướng xếp theo số thứ tự GIẢM DẦN (số lớn lên đầu).
        // "num-asc" là chiều ngược lại (số nhỏ lên đầu). Skin không có số luôn xếp cuối,
        // giữ thứ tự trong skins.json.

        // Khi đang tìm kiếm: tên tướng bắt đầu bằng từ khóa xếp đầu, rồi tên tướng chứa từ khóa, cuối cùng là khớp tên skin.

        const dir = mode === "num-asc" ? 1 : -1;

        // 0: có từ trong tên tướng BẮT ĐẦU bằng từ khóa (nak -> Nakroth), 1: tên tướng chỉ chứa từ khóa
        // (nak -> Kriknak), 2: chỉ khớp tên skin
        const tier = s => {

            if(!tokens || !tokens.length) return 0;

            const hero = normalizeSkinText(s.hero);
            const words = hero.split(/\s+/);

            let best = 2;

            tokens.forEach(t => {

                if(words.some(w => w.startsWith(t))) best = Math.min(best, 0);
                else if(hero.includes(t)) best = Math.min(best, 1);

            });

            return best;

        };

        sorted.sort((a, b) => {

            const ta = tier(a);
            const tb = tier(b);

            if(ta !== tb) return ta - tb;

            const ra = skinHeroRank.get(a.hero);
            const rb = skinHeroRank.get(b.hero);

            if(ra !== rb) return ra - rb;

            if(a.sort !== b.sort){

                if(a.sort === null) return 1;
                if(b.sort === null) return -1;

                return (a.sort - b.sort) * dir;

            }

            // Cùng số thứ tự + cùng tên gốc: các phiên bản v1, v2, v3... xếp TĂNG dần
            if(a.base === b.base && a.ver !== b.ver) return a.ver - b.ver;

            return byOrder(a, b);

        });

    }

    return sorted;

}

function renderSkinResults(){

    const query = normalizeSkinText(skinSearchInput.value);

    if(skinLoadError){

        setSkinEmpty(true, "Không tải được skins.json. Hãy chạy trang qua máy chủ (GitHub Pages, Live Server...) thay vì mở file trực tiếp.");

        return;

    }

    if(!query){

        setSkinEmpty(true, "Nhập tên tướng hoặc skin (VD: Hayate Bạch lang) để tìm ảnh trang phục");

        return;

    }

    const tokens = query.split(/\s+/);

    const matches = sortSkins(
        skinCatalog.filter(
            s => tokens.every(t => s.key.includes(t))
        ),
        tokens
    );

    if(matches.length === 0){

        setSkinEmpty(true, "Không tìm thấy skin nào khớp với \"" + skinSearchInput.value.trim() + "\"");

        return;

    }

    setSkinEmpty(false);

    skinResults.innerHTML = "";

    matches.forEach(skin => skinResults.appendChild(createSkinCard(skin, false)));

}

function createSkinCard(skin, inTray){

    const card = document.createElement("div");

    card.className = "skin-card";

    card.title = skin.hero + " - " + skin.name;

    const img = document.createElement("img");

    img.src = skin.thumb;

    img.alt = skin.hero + " - " + skin.name;

    img.loading = "lazy";

    img.draggable = false;

    img.addEventListener("error", () => {

        skinBrokenImages.add(skin);

        card.classList.add("skin-broken");

        card.title = "Chưa có file ảnh: " + skin.image;

    });

    card.append(img);

    if(inTray){

        const remove = document.createElement("button");

        remove.type = "button";

        remove.className = "skin-card-remove";

        remove.title = "Bỏ chọn";

        remove.textContent = "✖";

        remove.addEventListener("click", e => {

            e.stopPropagation();

            toggleSkin(skin);

        });

        card.appendChild(remove);

    }else{

        card.classList.toggle("selected", skinIsSelected(skin));

        card.addEventListener("click", () => {

            if(skinBrokenImages.has(skin)){

                showToast("Skin này chưa có file ảnh", "error");

                return;

            }

            toggleSkin(skin);

        });

    }

    return card;

}

function toggleSkin(skin){

    const i = skinSelected.indexOf(skin);

    if(i >= 0){

        skinSelected.splice(i, 1);

    }else{

        skinSelected.push(skin);

    }

    renderSkinResults();

    renderSkinTray();

}

function renderSkinTray(){

    skinSelectedTray.innerHTML = "";

    skinSelectedTitle.textContent = "Skin bạn đã chọn (" + skinSelected.length + ")";

    skinSelected.forEach(skin => skinSelectedTray.appendChild(createSkinCard(skin, true)));

    skinAddBtn.disabled = skinSelected.length === 0 || skinAdding;

    skinClearBtn.disabled = skinSelected.length === 0 || skinAdding;

    skinAddBtn.textContent = skinSelected.length > 0
        ? "➕ Thêm " + skinSelected.length + " skin vào danh sách"
        : "➕ Thêm vào danh sách";

}

async function openSkinModal(){

    skinModal.classList.remove("hidden");

    renderSkinResults();

    renderSkinTray();

    skinSearchInput.focus();

    if(!skinCatalog){

        skinEmptyText.textContent = "Đang tải danh sách skin...";

        await loadSkinCatalog();

        renderSkinResults();

    }

}

function closeSkinModal(){

    skinModal.classList.add("hidden");

}

async function addSelectedSkins(){

    if(skinAdding || skinSelected.length === 0) return;

    skinAdding = true;

    renderSkinTray();

    setStatus("Đang tải ảnh skin...");

    const blobs = [];

    const failed = [];

    for(const skin of skinSelected){

        try{

            const res = await fetch(skin.image);

            if(!res.ok) throw new Error("HTTP " + res.status);

            const blob = await res.blob();

            if(!blob.type.startsWith("image/")) throw new Error("Không phải ảnh");

            blobs.push(blob);

        }catch(err){

            console.error(skin.image, err);

            failed.push(skin);

        }

    }

    if(blobs.length > 0 && typeof handleImageUpload === "function"){

        await handleImageUpload(blobs);

    }

    skinAdding = false;

    if(failed.length > 0){

        skinSelected = failed;

        renderSkinResults();

        renderSkinTray();

        showToast(
            "Không tải được " + failed.length + " skin (thiếu file hoặc bị chặn CORS)",
            "error"
        );

        if(blobs.length > 0){

            setStatus("Đã thêm " + blobs.length + " skin, " + failed.length + " skin lỗi");

        }else{

            setStatus("Không thêm được skin nào");

        }

        return;

    }

    showToast("Đã thêm " + blobs.length + " skin", "success");

    skinSelected = [];

    closeSkinModal();

}


/* ===========================================
   EVENTS
=========================================== */

if(skinPickerBtn){

    skinPickerBtn.addEventListener("click", openSkinModal);

    skinModalCloseBtn.addEventListener("click", closeSkinModal);

    skinCancelBtn.addEventListener("click", closeSkinModal);

    skinAddBtn.addEventListener("click", addSelectedSkins);

    skinSearchInput.addEventListener("input", renderSkinResults);

    skinSortSelect.addEventListener("change", renderSkinResults);

    skinClearBtn.addEventListener("click", () => {

        skinSelected = [];

        renderSkinResults();

        renderSkinTray();

    });

    skinModal.addEventListener("mousedown", e => {

        if(e.target === skinModal) closeSkinModal();

    });

    document.addEventListener("keydown", e => {

        if(e.key === "Escape" && !skinModal.classList.contains("hidden")){

            closeSkinModal();

        }

    });

}
