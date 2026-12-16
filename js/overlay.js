/* ===========================================
OVERLAY
=========================================== */

let overlayBackground = null;
let overlayLayers = [];

let dragLayer = null;
let resizingLayer = null;

let resizeHandleSize = 12;

let offsetX = 0;
let offsetY = 0;

let selectedLayer = -1;
let editingLayer = -1;
let overlayZoom = 0.5;

const overlayBtn =
    document.getElementById("overlayBtn");

const gridModeBtn =
    document.getElementById("gridModeBtn");

const gridToolbarControls =
    document.getElementById("gridToolbarControls");

const gridZoomControls =
    document.getElementById("gridZoomControls");

const sidebarPanel =
    document.getElementById("sidebarPanel");

const previewWrapper =
    document.getElementById("previewWrapper");

const overlayWorkspace =
    document.getElementById("overlayWorkspace");

const overlayCanvas =
    document.getElementById("overlayCanvas");

const overlayCtx =
    overlayCanvas.getContext("2d");

const overlayBgSelect =
    document.getElementById("overlayBgSelect");

const overlayLayerSelect =
    document.getElementById("overlayLayerSelect");

const overlayAddLayerBtn =
    document.getElementById("overlayAddLayerBtn");

const overlayLayersList =
    document.getElementById("overlayLayersList");

const overlayEmptyMsg =
    document.getElementById("overlayEmptyMsg");

const overlayExportBtn =
    document.getElementById("overlayExportBtn");

const overlayCloseBtn =
    document.getElementById("overlayCloseBtn");

const overlayZoomRange =
    document.getElementById(
        "overlayZoomRange"
    );

const overlayZoomText =
    document.getElementById(
        "overlayZoomText"
    );

/* ===========================================
OPEN / CLOSE
=========================================== */

function openOverlay(){

    previewWrapper.classList.add("hidden");


    const gridSettingsPanel = document.getElementById("gridSettingsPanel");
    if(gridSettingsPanel) gridSettingsPanel.classList.add("hidden");
    const gridSettingsBtn = document.getElementById("gridSettingsBtn");
    if(gridSettingsBtn) gridSettingsBtn.classList.remove("active");

    if(gridToolbarControls) gridToolbarControls.classList.add("hidden");

    if(gridZoomControls) gridZoomControls.classList.add("hidden");

    overlayWorkspace.classList.remove("hidden");

    if(gridModeBtn) gridModeBtn.classList.remove("active");

    if(overlayBtn) overlayBtn.classList.add("active");

    buildOverlaySelector();

    // Ảnh nền cũ đã bị xóa khỏi danh sách -> chọn lại ảnh đầu (hoặc bỏ nền nếu hết ảnh)

    if(overlayBackground && !files.includes(overlayBackground)){

        overlayBackground = files[0] || null;

    }

    if(
        !overlayBackground &&
        files.length > 0
    ){
        overlayBackground = files[0];
    }

    renderOverlayLayersList();

    renderOverlay();

    if(typeof setStatus === "function"){
        setStatus("Đang ở chế độ Ghép chồng");
    }
}

function closeOverlay(){

    overlayWorkspace.classList.add("hidden");

    previewWrapper.classList.remove("hidden");


    if(gridToolbarControls) gridToolbarControls.classList.remove("hidden");

    updateGridZoomVisibility();

    if(overlayBtn) overlayBtn.classList.remove("active");

    if(gridModeBtn) gridModeBtn.classList.add("active");

    if(typeof setStatus === "function"){
        setStatus("Đang ở chế độ Ghép lưới");
    }
}

overlayBtn.addEventListener("click", openOverlay);

if(gridModeBtn){
    gridModeBtn.addEventListener("click", closeOverlay);
}

if(overlayCloseBtn){
    overlayCloseBtn.addEventListener("click", closeOverlay);
}

/* ===========================================
BACKGROUND
=========================================== */

function buildOverlaySelector(){

    overlayBgSelect.innerHTML = "";

    if(overlayLayerSelect){
        overlayLayerSelect.innerHTML = "";
    }

    if(files.length === 0){

        overlayBgSelect.add(new Option("Chưa có ảnh", ""));

        if(overlayLayerSelect){
            overlayLayerSelect.add(new Option("Chưa có ảnh", ""));
        }

        return;
    }

    files.forEach(
        (img,index)=>{

            overlayBgSelect.add(
                new Option(
                    "Ảnh " + (index + 1),
                    index
                )
            );

            if(overlayLayerSelect){
                overlayLayerSelect.add(
                    new Option(
                        "Ảnh " + (index + 1),
                        index
                    )
                );
            }
        }
    );

    const bgIndex = files.indexOf(overlayBackground);

    if(bgIndex >= 0){

        overlayBgSelect.value = bgIndex;

    }

    if(overlayLayerSelect && files.length > 1){
        overlayLayerSelect.value = "1";
    }
}

function addOverlayLayerFromImage(img, name, x = 40, y = 40){

    if(!img) return;

    overlayLayers.push({

        image: img,

        name: name || ("Lớp " + (overlayLayers.length + 1)),

        x,

        y,

        width: img.width * 0.5,

        height: img.height * 0.5,

        opacity: 1,

        visible: true

    });

    selectedLayer = overlayLayers.length - 1;
    editingLayer = selectedLayer;

    renderOverlayLayersList();
    renderOverlay();
}

if(overlayAddLayerBtn){

    overlayAddLayerBtn.addEventListener("click", ()=>{

        if(files.length === 0){
            if(typeof showToast === "function"){
                showToast("Hãy thêm ảnh trước.", "error");
            }
            return;
        }

        const idx = Number(overlayLayerSelect.value);
        const img = files[idx];

        if(!img) return;

        addOverlayLayerFromImage(img, "Ảnh " + (idx + 1));

        if(typeof setStatus === "function"){
            setStatus("Đã thêm lớp Ảnh " + (idx + 1));
        }

    });

}

function renderOverlayLayersList(){

    if(!overlayLayersList) return;

    overlayLayersList.innerHTML = "";

    if(overlayLayers.length === 0){

        const empty = document.createElement("p");
        empty.className = "overlay-layers-empty";
        empty.textContent = "Chưa có lớp ảnh phụ nào.";
        overlayLayersList.appendChild(empty);

        if(overlayEmptyMsg){
            overlayEmptyMsg.classList.remove("hidden");
        }

        return;
    }

    if(overlayEmptyMsg){
        overlayEmptyMsg.classList.add("hidden");
    }

    for(let i = overlayLayers.length - 1; i >= 0; i--){

        const layer = overlayLayers[i];

        const item = document.createElement("div");
        item.className = "overlay-layer-item";
        if(i === selectedLayer) item.classList.add("selected");
        if(layer.visible === false) item.classList.add("is-hidden-layer");

        const thumb = document.createElement("img");
        thumb.className = "overlay-layer-thumb";
        thumb.src = layer.image.src;

        const info = document.createElement("div");
        info.className = "overlay-layer-info";

        const title = document.createElement("div");
        title.className = "overlay-layer-name";
        title.textContent = layer.name || ("Lớp " + (i + 1));

        const opacityInput = document.createElement("input");
        opacityInput.type = "range";
        opacityInput.min = "0";
        opacityInput.max = "100";
        opacityInput.value = Math.round((layer.opacity ?? 1) * 100);
        opacityInput.className = "overlay-layer-opacity";
        opacityInput.title = "Độ mờ (Opacity)";

        opacityInput.addEventListener("input", e=>{
            e.stopPropagation();
            layer.opacity = Number(opacityInput.value) / 100;
            renderOverlay();
        });

        opacityInput.addEventListener("click", e=>e.stopPropagation());

        info.appendChild(title);
        info.appendChild(opacityInput);

        const actions = document.createElement("div");
        actions.className = "overlay-layer-actions";

        const visBtn = document.createElement("button");
        visBtn.type = "button";
        visBtn.title = layer.visible === false ? "Hiện lớp" : "Ẩn lớp";
        visBtn.textContent = layer.visible === false ? "🙈" : "👁";
        visBtn.addEventListener("click", e=>{
            e.stopPropagation();
            layer.visible = layer.visible === false;
            renderOverlayLayersList();
            renderOverlay();
        });

        const upBtn = document.createElement("button");
        upBtn.type = "button";
        upBtn.title = "Đưa lên trên";
        upBtn.textContent = "▲";
        upBtn.addEventListener("click", e=>{
            e.stopPropagation();
            if(i < overlayLayers.length - 1){
                const tmp = overlayLayers[i];
                overlayLayers[i] = overlayLayers[i + 1];
                overlayLayers[i + 1] = tmp;
                selectedLayer = i + 1;
                editingLayer = i + 1;
                renderOverlayLayersList();
                renderOverlay();
            }
        });

        const rmBtn = document.createElement("button");
        rmBtn.type = "button";
        rmBtn.className = "ol-remove";
        rmBtn.title = "Xóa lớp";
        rmBtn.textContent = "×";
        rmBtn.addEventListener("click", e=>{
            e.stopPropagation();
            overlayLayers.splice(i, 1);
            if(selectedLayer === i) selectedLayer = -1;
            else if(selectedLayer > i) selectedLayer--;
            if(editingLayer === i) editingLayer = -1;
            else if(editingLayer > i) editingLayer--;
            renderOverlayLayersList();
            renderOverlay();
        });

        actions.appendChild(visBtn);
        actions.appendChild(upBtn);
        actions.appendChild(rmBtn);

        item.addEventListener("click", ()=>{
            selectedLayer = i;
            editingLayer = i;
            renderOverlayLayersList();
            renderOverlay();
        });

        item.appendChild(thumb);
        item.appendChild(info);
        item.appendChild(actions);

        overlayLayersList.appendChild(item);
    }
}

overlayBgSelect.addEventListener(
    "change",
    ()=>{

        overlayBackground =
            files[
                Number(
                    overlayBgSelect.value
                )
            ];

        renderOverlay();
    }
);

/* ===========================================
RENDER
=========================================== */

function drawOverlayToContext(ctx, width, height, showGuides){

    ctx.clearRect(0, 0, width, height);

    ctx.drawImage(overlayBackground, 0, 0);

    overlayLayers.forEach((layer, index)=>{

        if(layer.visible === false) return;

        ctx.globalAlpha = layer.opacity ?? 1;

        ctx.drawImage(
            layer.image,
            layer.x,
            layer.y,
            layer.width,
            layer.height
        );

        ctx.globalAlpha = 1;

        if(showGuides && index === editingLayer){

            ctx.strokeStyle = "#00a2ff";
            ctx.lineWidth = 2;
            ctx.strokeRect(
                layer.x,
                layer.y,
                layer.width,
                layer.height
            );

            ctx.fillStyle = "#00a2ff";
            ctx.fillRect(
                layer.x + layer.width - 6,
                layer.y + layer.height - 6,
                12,
                12
            );

            ctx.fillStyle = "#ff3b30";
            ctx.beginPath();
            ctx.arc(
                layer.x + layer.width,
                layer.y,
                10,
                0,
                Math.PI * 2
            );
            ctx.fill();

            ctx.fillStyle = "#ffffff";
            ctx.fillText(
                "×",
                layer.x + layer.width - 3,
                layer.y + 4
            );
        }

    });

    ctx.globalAlpha = 1;
}

function renderOverlay(){

    if(!overlayBackground){

        overlayCanvas.width = 0;
        overlayCanvas.height = 0;
        overlayCanvas.style.display = "none";

        if(overlayEmptyMsg){
            overlayEmptyMsg.classList.remove("hidden");
        }

        return;
    }

    if(overlayEmptyMsg){
        overlayEmptyMsg.classList.toggle("hidden", overlayLayers.length > 0);
    }

    overlayCanvas.style.display = "";

    overlayCanvas.width = overlayBackground.width;
    overlayCanvas.height = overlayBackground.height;

    drawOverlayToContext(
        overlayCtx,
        overlayCanvas.width,
        overlayCanvas.height,
        true
    );

    applyOverlayZoom();
}

overlayCanvas.addEventListener(
    "dragover",
    e=>{
        e.preventDefault();
    }
);

overlayCanvas.addEventListener(
    "drop",
    e=>{

        e.preventDefault();

        const imageIndex =
            Number(
                e.dataTransfer.getData(
                    "image-index"
                )
            );

        const img =
            files[imageIndex];

        if(!img) return;

        const rect =
            overlayCanvas.getBoundingClientRect();

        const x =
            (e.clientX - rect.left)
            / overlayZoom;

        const y =
            (e.clientY - rect.top)
            / overlayZoom;

        addOverlayLayerFromImage(img, "Ảnh " + (imageIndex + 1), x, y);
    }
);

function isResizeHandleHit(
    layer,
    x,
    y
){

    return (
        x >= layer.x + layer.width - 12 &&
        x <= layer.x + layer.width + 12 &&
        y >= layer.y + layer.height - 12 &&
        y <= layer.y + layer.height + 12
    );
}   

overlayCanvas.addEventListener(
    "mousedown",
    e=>{

        const rect =
            overlayCanvas.getBoundingClientRect();

        const mx =
            (e.clientX - rect.left) / overlayZoom;

        const my =
            (e.clientY - rect.top) / overlayZoom;

        let hitLayer = false;

        for(
            let i =
                overlayLayers.length - 1;
            i >= 0;
            i--
        ){

            const layer =
                overlayLayers[i];

            if(
                i === editingLayer &&
                isDeleteButtonHit(
                    layer,
                    mx,
                    my
                )
            ){
                overlayLayers.splice(i,1);
                editingLayer = -1;
                selectedLayer = -1;
                renderOverlayLayersList();
                renderOverlay();
                return;
            }

            if(
                i === editingLayer &&
                isResizeHandleHit(
                    layer,
                    mx,
                    my
                )
            ){
                resizingLayer = layer;
                selectedLayer = i;
                renderOverlayLayersList();
                return;
            }

            if(
                layer.visible !== false &&
                mx >= layer.x &&
                mx <= layer.x + layer.width &&
                my >= layer.y &&
                my <= layer.y + layer.height
            ){

                hitLayer = true;

                dragLayer = layer;
                selectedLayer = i;

                offsetX =
                    mx - layer.x;

                offsetY =
                    my - layer.y;

                renderOverlayLayersList();
                break;
            }
        }

        // click vùng trống
        if(!hitLayer){

            editingLayer = -1;
            selectedLayer = -1;

            renderOverlayLayersList();
            renderOverlay();
        }
    }
);

overlayCanvas.addEventListener(
    "dblclick",
    e=>{

        const rect =
            overlayCanvas.getBoundingClientRect();

        const mx =
            (e.clientX - rect.left) / overlayZoom;

        const my =
            (e.clientY - rect.top) / overlayZoom;

        for(
            let i =
                overlayLayers.length - 1;
            i >= 0;
            i--
        ){

            const layer =
                overlayLayers[i];

            if(
                mx >= layer.x &&
                mx <= layer.x + layer.width &&
                my >= layer.y &&
                my <= layer.y + layer.height
            ){

                editingLayer = i;

                renderOverlay();

                return;
            }
        }
    }
);

overlayCanvas.addEventListener(
    "mousemove",
    e=>{

        const rect =
            overlayCanvas.getBoundingClientRect();

        const mx =
            (e.clientX - rect.left) /
            overlayZoom;

        const my =
            (e.clientY - rect.top) /
            overlayZoom;

        // RESIZE ƯU TIÊN TRƯỚC
        if(resizingLayer){

            let newW = Math.max(20, mx - resizingLayer.x);
            let newH = Math.max(20, my - resizingLayer.y);

            if(e.shiftKey && resizingLayer.image && resizingLayer.image.height){
                const aspect = resizingLayer.image.width / resizingLayer.image.height;
                newH = Math.max(20, newW / aspect);
            }

            resizingLayer.width = newW;
            resizingLayer.height = newH;

            renderOverlay();

            return;
        }

        // DRAG
        if(dragLayer){

            dragLayer.x =
                mx - offsetX;

            dragLayer.y =
                my - offsetY;

            renderOverlay();

            return;
        }

        // HOVER CURSOR
        let cursor = "default";
        for(let i = overlayLayers.length - 1; i >= 0; i--){
            const layer = overlayLayers[i];
            if(layer.visible === false) continue;

            if(i === editingLayer && isDeleteButtonHit(layer, mx, my)){
                cursor = "pointer";
                break;
            }
            if(i === editingLayer && isResizeHandleHit(layer, mx, my)){
                cursor = "nwse-resize";
                break;
            }
            if(
                mx >= layer.x &&
                mx <= layer.x + layer.width &&
                my >= layer.y &&
                my <= layer.y + layer.height
            ){
                cursor = "move";
                break;
            }
        }
        overlayCanvas.style.cursor = cursor;
    }
);

window.addEventListener(
    "mouseup",
    ()=>{
        dragLayer = null;
        resizingLayer = null;
    }
);

/* ===========================================
EXPORT
=========================================== */

function buildCleanOverlayCanvas(){

    if(!overlayBackground) return null;

    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = overlayBackground.width;
    exportCanvas.height = overlayBackground.height;
    const exportCtx = exportCanvas.getContext("2d");

    drawOverlayToContext(
        exportCtx,
        exportCanvas.width,
        exportCanvas.height,
        false
    );

    return exportCanvas;
}

overlayExportBtn.addEventListener(
    "click",
    ()=>{

        if(typeof openExportModal === "function"){
            openExportModal("overlay");
            return;
        }

        const exportCanvas = buildCleanOverlayCanvas();
        if(!exportCanvas){
            if(typeof showToast === "function"){
                showToast("Chưa có ảnh nền để xuất.", "error");
            }
            return;
        }

        exportCanvas.toBlob(blob=>{
            if(!blob) return;

            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = "overlay-" + Date.now() + ".png";
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            if(typeof showToast === "function"){
                showToast("Đã xuất ảnh ghép chồng PNG", "success");
            }
        }, "image/png");
    }
);

/* ===========================================
ZOOM
=========================================== */

function applyOverlayZoom(){

    overlayCanvas.style.width =
        (overlayCanvas.width * overlayZoom) + "px";

    overlayCanvas.style.height =
        (overlayCanvas.height * overlayZoom) + "px";
}

function isDeleteButtonHit(
    layer,
    x,
    y
){

    const dx =
        x - (layer.x + layer.width);

    const dy =
        y - layer.y;

    return (
        dx * dx +
        dy * dy
    ) <= 100;
}

document.addEventListener(
    "keydown",
    e=>{

        if(
            overlayWorkspace.classList.contains("hidden") ||
            e.key !== "Delete"
        ){
            return;
        }

        if(
            selectedLayer < 0
        ){
            return;
        }

        overlayLayers.splice(
            selectedLayer,
            1
        );

        selectedLayer = -1;
        editingLayer = -1;

        renderOverlayLayersList();
        renderOverlay();
    }
);

function setOverlayZoom(percent){

    const clamped = Math.max(20, Math.min(300, Math.round(percent)));

    overlayZoom = clamped / 100;

    overlayZoomRange.value = clamped;

    overlayZoomText.textContent = clamped + "%";

    applyOverlayZoom();
}

overlayZoomRange.addEventListener(
    "input",
    ()=>{
        setOverlayZoom(Number(overlayZoomRange.value));
    }
);

const overlayZoomFitBtn = document.getElementById("overlayZoomFitBtn");
const overlayZoom100Btn = document.getElementById("overlayZoom100Btn");
const overlayCanvasWrapper = document.getElementById("overlayCanvasWrapper");

if(overlayZoom100Btn){
    overlayZoom100Btn.addEventListener("click", ()=>setOverlayZoom(100));
}

if(overlayZoomFitBtn){
    overlayZoomFitBtn.addEventListener("click", ()=>{
        if(!overlayCanvasWrapper || !overlayBackground) return;
        const availW = Math.max(100, overlayCanvasWrapper.clientWidth - 64);
        const availH = Math.max(100, overlayCanvasWrapper.clientHeight - 64);
        const fitRatio = Math.min(availW / overlayBackground.width, availH / overlayBackground.height);
        setOverlayZoom(fitRatio * 100);
    });
}

if(overlayCanvasWrapper){
    overlayCanvasWrapper.addEventListener("wheel", e=>{
        if(!e.ctrlKey || !overlayBackground) return;
        e.preventDefault();
        const delta = e.deltaY < 0 ? 10 : -10;
        setOverlayZoom(Number(overlayZoomRange.value) + delta);
    }, { passive: false });
}


/* ===========================================
   ĐỒNG BỘ KHI DANH SÁCH ẢNH (CỘT TRÁI) THAY ĐỔI
   Được renderSidebar() gọi mỗi khi thêm / xóa / đổi chỗ ảnh.
=========================================== */

function onFilesChanged(){

    if(overlayWorkspace.classList.contains("hidden")) return;

    // giữ lại ảnh đang chọn trong ô "thêm lớp" nếu còn hợp lệ

    const prevLayerPick = overlayLayerSelect ? overlayLayerSelect.value : "";

    if(overlayBackground && !files.includes(overlayBackground)){

        overlayBackground = null;

    }

    if(!overlayBackground && files.length > 0){

        overlayBackground = files[0];

    }

    buildOverlaySelector();

    if(
        overlayLayerSelect &&
        prevLayerPick !== "" &&
        Number(prevLayerPick) < files.length
    ){

        overlayLayerSelect.value = prevLayerPick;

    }

    renderOverlayLayersList();

    renderOverlay();

}
