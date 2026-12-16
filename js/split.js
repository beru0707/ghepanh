/* ===========================================
   Tách ảnh ghép thành từng khung (giữ nguyên độ phân giải)
=========================================== */

let splitIndex = -1;
let splitBusy = false;

const splitModal = document.getElementById("splitModal");
const splitCanvas = document.getElementById("splitPreviewCanvas");
const splitColsInput = document.getElementById("splitColsInput");
const splitRowsInput = document.getElementById("splitRowsInput");
const splitPadInput = document.getElementById("splitPadInput");
const splitGapInput = document.getElementById("splitGapInput");
const splitSyncCellInput = document.getElementById("splitSyncCellInput");
const splitInfo = document.getElementById("splitInfo");
const splitConfirmBtn = document.getElementById("splitConfirmBtn");

function splitNum(el, min, fallback) {
    const v = parseInt(el.value, 10);
    return Number.isFinite(v) ? Math.max(min, v) : fallback;
}

function getSplitParams() {
    return {
        cols: splitNum(splitColsInput, 1, 1),
        rows: splitNum(splitRowsInput, 1, 1),
        pad: splitNum(splitPadInput, 0, 0),
        gap: splitNum(splitGapInput, 0, 0)
    };
}

// Danh sách hình chữ nhật các khung (toạ độ nguyên, theo px ảnh gốc)
function computeSplitRects(W, H, p) {
    const cw = (W - 2 * p.pad - (p.cols - 1) * p.gap) / p.cols;
    const ch = (H - 2 * p.pad - (p.rows - 1) * p.gap) / p.rows;
    if (!(cw >= 1) || !(ch >= 1)) return [];
    const rects = [];
    for (let r = 0; r < p.rows; r++) {
        for (let c = 0; c < p.cols; c++) {
            const l = p.pad + c * (cw + p.gap);
            const t = p.pad + r * (ch + p.gap);
            const x = Math.round(l), y = Math.round(t);
            rects.push({
                x, y,
                w: Math.max(1, Math.round(l + cw) - x),
                h: Math.max(1, Math.round(t + ch) - y)
            });
        }
    }
    return rects;
}

function guessSplitParams(img) {
    const W = img.naturalWidth, H = img.naturalHeight;
    const gap = typeof gridGap === "number" ? gridGap : 0;
    const cols = Math.max(1, Math.round((W - gap) / (cellWidth + gap)));
    const rows = Math.max(1, Math.round((H - gap) / (cellHeight + gap)));
    return { cols, rows, pad: gap, gap };
}

function setSplitInputs(p) {
    splitColsInput.value = p.cols;
    splitRowsInput.value = p.rows;
    splitPadInput.value = p.pad;
    splitGapInput.value = p.gap;
}

function renderSplitPreview() {
    const img = files[splitIndex];
    if (!img) return;
    const W = img.naturalWidth, H = img.naturalHeight;
    const maxW = Math.min(640, window.innerWidth - 80);
    const maxH = Math.min(420, window.innerHeight - 280);
    const s = Math.min(maxW / W, maxH / H, 1);
    splitCanvas.width = Math.max(1, Math.round(W * s));
    splitCanvas.height = Math.max(1, Math.round(H * s));
    const ctx = splitCanvas.getContext("2d");
    ctx.clearRect(0, 0, splitCanvas.width, splitCanvas.height);
    ctx.drawImage(img, 0, 0, splitCanvas.width, splitCanvas.height);

    const rects = computeSplitRects(W, H, getSplitParams());
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#e0b04a";
    ctx.fillStyle = "rgba(224,176,74,.9)";
    ctx.font = "bold 12px sans-serif";
    rects.forEach((r, i) => {
        ctx.strokeRect(r.x * s + .5, r.y * s + .5, r.w * s - 1, r.h * s - 1);
        ctx.fillText(String(i + 1), r.x * s + 5, r.y * s + 15);
    });

    if (rects.length) {
        const f = rects[0];
        splitInfo.textContent = `${W}×${H}px → ${rects.length} khung, mỗi khung ~${f.w}×${f.h}px (giữ nguyên độ phân giải)`;
        splitConfirmBtn.disabled = splitBusy;
    } else {
        splitInfo.textContent = "Thông số không hợp lệ: lề/khoảng cách quá lớn so với ảnh.";
        splitConfirmBtn.disabled = true;
    }
}

function openSplitModal(index) {
    const img = files[index];
    if (!img || !splitModal) return;
    splitIndex = index;
    setSplitInputs(guessSplitParams(img));
    splitModal.classList.remove("hidden");
    renderSplitPreview();
}

function closeSplitModal() {
    if (splitBusy) return;
    splitModal.classList.add("hidden");
    splitIndex = -1;
}

function canvasToImage(canvas) {
    return new Promise((resolve, reject) => {
        canvas.toBlob(async blob => {
            if (!blob) return reject(new Error("toBlob failed"));
            const img = new Image();
            img.src = URL.createObjectURL(blob);
            try { await img.decode(); resolve(img); } catch (e) { reject(e); }
        }, "image/png");
    });
}

async function confirmSplit() {
    if (splitBusy) return;
    const src = files[splitIndex];
    if (!src) return;
    const p = getSplitParams();
    const rects = computeSplitRects(src.naturalWidth, src.naturalHeight, p);
    if (!rects.length) return;

    splitBusy = true;
    splitConfirmBtn.disabled = true;
    splitConfirmBtn.textContent = "Đang tách...";
    try {
        const cells = [];
        for (const r of rects) {
            const c = document.createElement("canvas");
            c.width = r.w;
            c.height = r.h;
            // Sao chép 1:1, không co giãn
            c.getContext("2d").drawImage(src, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
            cells.push(await canvasToImage(c));
        }

        files.splice(splitIndex, 1, ...cells);

        // Nếu đang dùng ảnh đã crop thì bỏ để ảnh mới hiện ra
        if (Array.isArray(croppedImages) && croppedImages.length) {
            croppedImages.length = 0;
        }
        selectedIndex = -1;

        if (splitSyncCellInput.checked) {
            cellWidth = rects[0].w;
            cellHeight = rects[0].h;
            if (p.pad === p.gap) gridGap = p.gap;
            manualCols = p.cols;
            colsInput.value = p.cols;
            const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
            set("cellWidthInput", cellWidth);
            set("cellHeightInput", cellHeight);
            set("gridGapRange", gridGap);
            const gt = document.getElementById("gridGapText");
            if (gt) gt.textContent = gridGap + "px";
            if (typeof updateAutoGridBtn === "function") updateAutoGridBtn();
        }

        updateImageCount();
        renderSidebar();
        if (typeof mergeImages === "function") mergeImages();

        splitBusy = false;
        closeSplitModal();
        showToast(`Đã tách thành ${cells.length} khung ${rects[0].w}×${rects[0].h}px (giữ nguyên độ phân giải)`);
        setStatus(`Đã tách ${cells.length} khung`);
    } catch (err) {
        console.error(err);
        showToast("Tách ảnh thất bại");
    } finally {
        splitBusy = false;
        splitConfirmBtn.textContent = "⊞ Tách thành khung";
        splitConfirmBtn.disabled = false;
    }
}

if (splitModal) {
    [splitColsInput, splitRowsInput, splitPadInput, splitGapInput]
        .forEach(el => el.addEventListener("input", renderSplitPreview));

    document.getElementById("splitAutoBtn").addEventListener("click", () => {
        const img = files[splitIndex];
        if (!img) return;
        setSplitInputs(guessSplitParams(img));
        renderSplitPreview();
    });

    document.getElementById("splitModalCloseBtn").addEventListener("click", closeSplitModal);
    document.getElementById("splitCancelBtn").addEventListener("click", closeSplitModal);
    splitConfirmBtn.addEventListener("click", confirmSplit);
    splitModal.addEventListener("mousedown", e => { if (e.target === splitModal) closeSplitModal(); });
    document.addEventListener("keydown", e => {
        if (e.key === "Escape" && !splitModal.classList.contains("hidden")) closeSplitModal();
    });
}
