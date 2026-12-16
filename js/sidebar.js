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

            files.splice(index, 1);

            updateImageCount();

            renderSidebar();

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

    clearPreview();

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

function downloadSingleImage(index) {

    const src = (croppedImages.length > index && croppedImages[index])
        ? croppedImages[index]
        : files[index];

    if (!src) return;

    const w = src.naturalWidth || src.width;
    const h = src.naturalHeight || src.height;

    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    c.getContext("2d").drawImage(src, 0, 0, w, h);

    c.toBlob(blob => {

        if (!blob) {
            showToast("Không tải được ảnh");
            return;
        }

        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "anh-" + String(index + 1).padStart(2, "0") + ".png";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);

        showToast("Đã tải ảnh " + (index + 1) + " (" + w + "×" + h + "px)");

    }, "image/png");

}
