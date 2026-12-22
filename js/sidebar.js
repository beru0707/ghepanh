/* ===========================================
   SIDEBAR
=========================================== */

let dragIndex = -1;

let isSortingInternally = false;

/* ===========================================
   Render Sidebar
=========================================== */

function renderSidebar() {

    sidebar.innerHTML = "";

    if (typeof onFilesChanged === "function") {

        onFilesChanged();

    }

    if (files.length === 0) {

        const empty = document.createElement("p");

        empty.className = "sidebar-empty-msg";

        empty.innerHTML = "Chưa có ảnh nào.<br>Kéo thả hoặc bấm <strong>Thêm ảnh</strong>.";

        sidebar.appendChild(empty);

        return;

    }

    files.forEach((img, index) => {

        const item = document.createElement("div");
        item.className = "thumb-item";
        if (index === selectedIndex) {
            item.classList.add("selected");
        }
        item.draggable = true;
        item.title = `Ảnh ${index + 1} (${img.naturalWidth || img.width}×${img.naturalHeight || img.height} px)`;

        const badge = document.createElement("span");
        badge.className = "thumb-index";
        badge.textContent = index + 1;

        // ======================
        // Thumbnail
        // ======================

        const thumb = document.createElement("img");

        thumb.src = img.src;

        thumb.className = "thumb";

        thumb.draggable = false;

        // ======================
        // Delete
        // ======================

        const remove = document.createElement("button");

        remove.className = "remove-btn";

        remove.innerHTML = "✖";

        remove.title = "Xóa";

        remove.onclick = e => {

            e.stopPropagation();

            // Xóa đồng bộ cả files lẫn croppedImages (nếu không, bản crop còn sót
            // sẽ giữ canvas cũ hiển thị dù danh sách ảnh đã trống)
            const cropped = croppedImages.length > 0;
            const inSync = cropped && files.length === croppedImages.length;

            if (cropped) {

                croppedImages.splice(index, 1);

                if (inSync) files.splice(index, 1);

            } else {

                files.splice(index, 1);

            }

            if (selectedIndex === index) {

                selectedIndex = -1;

            } else if (selectedIndex > index) {

                selectedIndex--;

            }

            // Không còn ảnh nào -> dọn sạch mọi dữ liệu ghép/crop còn sót
            if (files.length === 0) {

                croppedImages.length = 0;

                previewImages.length = 0;

                selectedIndex = -1;

            }

            updateImageCount();

            renderSidebar();

            if (typeof updateResetCropBtn === "function") updateResetCropBtn();

            if (typeof mergeImages === "function") {

                mergeImages();

            }

            setStatus("Đã xóa ảnh");

        };

        // ======================
        // Select
        // ======================

        item.onclick = () => {

            document.querySelectorAll(".thumb-item")
                .forEach(el => {

                    el.classList.remove("selected");

                });

            item.classList.add("selected");

            selectedIndex = index;

        };


        // ======================
        // Double click: thêm làm lớp (chế độ Ghép chồng)
        // ======================

        item.addEventListener("dblclick", () => {

            const overlayEl = document.getElementById("overlayWorkspace");

            if (
                overlayEl &&
                !overlayEl.classList.contains("hidden") &&
                typeof addOverlayLayerFromImage === "function"
            ) {

                addOverlayLayerFromImage(img, "Ảnh " + (index + 1));

                setStatus("Đã thêm lớp Ảnh " + (index + 1));

            }

        });

        // ======================
        // Drag Start
        // ======================

        item.addEventListener(
            "dragstart",
            e=>{

                dragIndex = index;

                e.dataTransfer.setData(
                    "image-index",
                    index
                );

                isSortingInternally = true;

                item.classList.add(
                    "dragging"
                );
            }
        );

        // ======================
        // Drag End
        // ======================

        item.addEventListener(

            "dragend",

            () => {

                item.classList.remove("dragging");

                isSortingInternally = false;

                document
                    .querySelectorAll(".thumb-item")
                    .forEach(i => {

                        i.classList.remove("drag-over");

                        i.classList.remove("dimmed");

                    });

            }

        );

        // ======================
        // Drag Over
        // ======================

        item.addEventListener(

            "dragover",

            e => {

                e.preventDefault();

                e.stopPropagation();

                item.classList.add("drag-over");

            }

        );

        item.addEventListener(

            "dragleave",

            () => {

                item.classList.remove("drag-over");

            }

        );

        // ======================
        // Drop
        // ======================

        item.addEventListener(

            "drop",

            e => {

                e.preventDefault();

                e.stopPropagation();

                item.classList.remove("drag-over");

                if (dragIndex === index)
                    return;

                const img = files.splice(
                    dragIndex,
                    1
                )[0];

                files.splice(
                    index,
                    0,
                    img
                );

                renderSidebar();

                if (
                    typeof mergeImages === "function"
                ) {

                    mergeImages();

                }

                setStatus(
                    "Đã đổi vị trí ảnh"
                );

            }

        );

        item.appendChild(thumb);

        item.appendChild(badge);

        item.appendChild(remove);

        const splitBtn = document.createElement("button");
        splitBtn.type = "button";
        splitBtn.className = "split-btn";
        splitBtn.textContent = "⊞";
        splitBtn.title = "Tách ảnh ghép thành từng khung";
        splitBtn.onclick = (e) => {
            e.stopPropagation();
            if (typeof openSplitModal === "function") openSplitModal(index);
        };
        splitBtn.ondragstart = (e) => e.preventDefault();
        item.appendChild(splitBtn);

        const dlBtn = document.createElement("button");
        dlBtn.type = "button";
        dlBtn.className = "split-btn dl-btn";
        dlBtn.textContent = "⬇";
        dlBtn.title = "Tải ảnh này (PNG, giữ nguyên độ phân giải)";
        dlBtn.onclick = (e) => {
            e.stopPropagation();
            downloadSingleImage(index);
        };
        dlBtn.ondragstart = (e) => e.preventDefault();
        item.appendChild(dlBtn);

        sidebar.appendChild(item);

    });

}

/* ===========================================
   Add Image
=========================================== */

async function addImages(fileList) {

    for (const file of fileList) {

        const img = new Image();

        img.src = URL.createObjectURL(file);

        await img.decode();

        files.push(img);

    }

    updateImageCount();

    renderSidebar();

    if (typeof mergeImages === "function") {

        mergeImages();

    }

}

/* ===========================================
   Clear
=========================================== */

function clearImages() {

    files.length = 0;

    croppedImages.length = 0;

    previewImages.length = 0;

    mergedCanvas = null;

    selectedIndex = -1;

    renderSidebar();

    // renderPreview() đặt lại kích thước canvas về 0 khi không còn ảnh,
    // nhờ đó CSS ẩn canvas cũ đi (clearPreview() chỉ xóa pixel).
    if (typeof renderPreview === "function") {

        renderPreview();

    } else {

        clearPreview();

    }

    updateImageCount();

    if (typeof setOutputInfo === "function") {

        setOutputInfo("");

    }

    setStatus("Đã xóa toàn bộ ảnh");

}

/* ===========================================
   Move
=========================================== */

function moveImage(from, to) {

    if (
        from < 0 ||
        to < 0 ||
        from >= files.length ||
        to >= files.length
    ) {

        return;

    }

    const img = files.splice(
        from,
        1
    )[0];

    files.splice(
        to,
        0,
        img
    );

    renderSidebar();

    if (
        typeof mergeImages === "function"
    ) {

        mergeImages();

    }

}

/* ===========================================
   Keyboard
=========================================== */

document.addEventListener(

    "keydown",

    e => {

        const overlayEl = document.getElementById("overlayWorkspace");

        if (overlayEl && !overlayEl.classList.contains("hidden")) {

            return;

        }

        if (
            selectedIndex === -1
        ) return;

        // Delete

        if (e.key === "Delete") {

            files.splice(
                selectedIndex,
                1
            );

            selectedIndex = -1;

            renderSidebar();

            mergeImages();

            updateImageCount();

        }

        // ↑

        if (
            e.ctrlKey &&
            e.key === "ArrowUp"
        ) {

            if (selectedIndex > 0) {

                moveImage(
                    selectedIndex,
                    selectedIndex - 1
                );

                selectedIndex--;

            }

        }

        // ↓

        if (
            e.ctrlKey &&
            e.key === "ArrowDown"
        ) {

            if (
                selectedIndex <
                files.length - 1
            ) {

                moveImage(
                    selectedIndex,
                    selectedIndex + 1
                );

                selectedIndex++;

            }

        }

    }

);

/* ===========================================
   Tải riêng từng ảnh (ảnh đã cắt nếu có, ngược lại ảnh gốc)
=========================================== */

function getExportSource(index) {

    return (croppedImages.length > index && croppedImages[index])
        ? croppedImages[index]
        : files[index];

}

function imageToPngBlob(src) {

    const w = src.naturalWidth || src.width;
    const h = src.naturalHeight || src.height;

    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    c.getContext("2d").drawImage(src, 0, 0, w, h);

    return new Promise(resolve => c.toBlob(b => resolve({ blob: b, w, h }), "image/png"));

}

function triggerBlobDownload(blob, name) {

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

}

function exportImageName(index) {

    return "anh-" + String(index + 1).padStart(2, "0") + ".png";

}

async function downloadSingleImage(index) {

    const src = getExportSource(index);

    if (!src) return;

    const { blob, w, h } = await imageToPngBlob(src);

    if (!blob) {
        showToast("Không tải được ảnh");
        return;
    }

    triggerBlobDownload(blob, exportImageName(index));

    showToast("Đã tải ảnh " + (index + 1) + " (" + w + "×" + h + "px)");

}

/* ===========================================
   Tải tất cả (ZIP, không nén - PNG vốn đã nén)
=========================================== */

const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        t[n] = c >>> 0;
    }
    return t;
})();

function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
}

// entries: [{name, data:Uint8Array}] -> Blob (ZIP, method 0 = store)
function buildZip(entries) {

    const enc = new TextEncoder();
    const d = new Date();
    const dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const dosDate = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();

    const parts = [];
    const central = [];
    let offset = 0;

    for (const e of entries) {

        const name = enc.encode(e.name);
        const crc = crc32(e.data);
        const size = e.data.length;

        const lh = new DataView(new ArrayBuffer(30));
        lh.setUint32(0, 0x04034b50, true);
        lh.setUint16(4, 20, true);
        lh.setUint16(6, 0x0800, true);
        lh.setUint16(8, 0, true);
        lh.setUint16(10, dosTime, true);
        lh.setUint16(12, dosDate, true);
        lh.setUint32(14, crc, true);
        lh.setUint32(18, size, true);
        lh.setUint32(22, size, true);
        lh.setUint16(26, name.length, true);
        lh.setUint16(28, 0, true);
        parts.push(lh.buffer, name, e.data);

        const ch = new DataView(new ArrayBuffer(46));
        ch.setUint32(0, 0x02014b50, true);
        ch.setUint16(4, 20, true);
        ch.setUint16(6, 20, true);
        ch.setUint16(8, 0x0800, true);
        ch.setUint16(10, 0, true);
        ch.setUint16(12, dosTime, true);
        ch.setUint16(14, dosDate, true);
        ch.setUint32(16, crc, true);
        ch.setUint32(20, size, true);
        ch.setUint32(24, size, true);
        ch.setUint16(28, name.length, true);
        ch.setUint32(42, offset, true);
        central.push(ch.buffer, name);

        offset += 30 + name.length + size;

    }

    const cdSize = central.reduce((s, p) => s + (p.byteLength ?? p.length), 0);

    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, entries.length, true);
    end.setUint16(10, entries.length, true);
    end.setUint32(12, cdSize, true);
    end.setUint32(16, offset, true);

    return new Blob([...parts, ...central, end.buffer], { type: "application/zip" });

}

let zipBusy = false;

async function downloadAllImagesZip() {

    if (zipBusy || files.length === 0) return;

    zipBusy = true;
    const btn = document.getElementById("downloadZipBtn");
    if (btn) btn.disabled = true;
    setStatus("Đang nén ZIP...");

    try {

        const entries = [];
        const n = croppedImages.length > 0 ? croppedImages.length : files.length;

        for (let i = 0; i < n; i++) {

            const src = getExportSource(i);
            if (!src) continue;

            const { blob } = await imageToPngBlob(src);
            entries.push({
                name: exportImageName(i),
                data: new Uint8Array(await blob.arrayBuffer())
            });

        }

        triggerBlobDownload(buildZip(entries), "anh-tach-rieng.zip");
        showToast("Đã tải ZIP gồm " + entries.length + " ảnh");
        setStatus("Đã tải ZIP");

    } catch (err) {

        console.error(err);
        showToast("Tải ZIP thất bại");

    } finally {

        zipBusy = false;
        if (btn) btn.disabled = false;

    }

}

document.getElementById("downloadZipBtn")
    ?.addEventListener("click", downloadAllImagesZip);
