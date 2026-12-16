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

const previewWrapper =
    document.getElementById("previewWrapper");

const overlayWorkspace =
    document.getElementById("overlayWorkspace");

const overlayCanvas =
    document.getElementById("overlayCanvas");

const overlayCtx =
    overlayCanvas.getContext("2d");

const overlayCanvasWrapper =
    document.getElementById("overlayCanvasWrapper");

const overlayEmptyMsg =
    document.getElementById("overlayEmptyMsg");

const overlayBgSelect =
    document.getElementById("overlayBgSelect");

const overlayZoomRange =
    document.getElementById(
        "overlayZoomRange"
    );

const overlayZoomText =
    document.getElementById(
        "overlayZoomText"
    );

const overlayFitBtn =
    document.getElementById("overlayFitBtn");

const overlayLayersList =
    document.getElementById("overlayLayersList");

const overlayLayerCount =
    document.getElementById("overlayLayerCount");

/* ===========================================
MODE (Lưới <-> Ghép chồng)
=========================================== */

function isOverlayMode(){

    return document.body.classList.contains(
        "mode-overlay"
    );
}

function setMode(mode){

    const overlay = mode === "overlay";

    document.body.classList.toggle(
        "mode-overlay",
        overlay
    );

    previewWrapper.classList.toggle(
        "hidden",
        overlay
    );

    overlayWorkspace.classList.toggle(
        "hidden",
        !overlay
    );

    gridModeBtn.classList.toggle(
        "active",
        !overlay
    );

    overlayBtn.classList.toggle(
        "active",
        overlay
    );

    gridModeBtn.setAttribute(
        "aria-selected",
        String(!overlay)
    );

    overlayBtn.setAttribute(
        "aria-selected",
        String(overlay)
    );

    dragLayer = null;
    resizingLayer = null;

    if(overlay){

        ensureOverlayBackground();

        buildOverlaySelector();

        renderOverlay();

        renderLayersList();

        setStatus("Chế độ ghép chồng");

    }else{

        setStatus("Chế độ lưới");
    }
}

function openOverlay(){

    setMode("overlay");
}

overlayBtn.addEventListener(
    "click",
    openOverlay
);

gridModeBtn.addEventListener(
    "click",
    ()=>{
        setMode("grid");
    }
);

/* Được sidebar gọi mỗi khi danh sách ảnh thay đổi */

function onFilesChanged(){

    if(!isOverlayMode()) return;

    ensureOverlayBackground();

    buildOverlaySelector();

    renderOverlay();
}

/* ===========================================
BACKGROUND
=========================================== */

function ensureOverlayBackground(){

    if(
        overlayBackground &&
        files.includes(overlayBackground)
    ){
        return;
    }

    overlayBackground =
        files.length > 0
            ? files[0]
            : null;
}

function buildOverlaySelector(){

    overlayBgSelect.innerHTML = "";

    files.forEach(
        (img,index)=>{

            overlayBgSelect.add(
                new Option(
                    "Ảnh " + (index + 1),
                    index
                )
            );
        }
    );

    const current =
        files.indexOf(overlayBackground);

    if(current >= 0){

        overlayBgSelect.value = current;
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

function updateOverlayEmptyMsg(){

    if(overlayBackground){

        overlayEmptyMsg.classList.add("hidden");

        return;
    }

    overlayEmptyMsg.textContent =
        "Chưa có ảnh nào. Hãy thêm ảnh ở danh sách bên trái, ảnh đầu tiên sẽ làm ảnh nền.";

    overlayEmptyMsg.classList.remove("hidden");
}

function renderOverlay(withHandles = true){

    updateOverlayEmptyMsg();

    if(!overlayBackground){

        overlayCanvas.style.display = "none";

        return;
    }

    overlayCanvas.style.display = "";

    overlayCanvas.width =
        overlayBackground.width;

    overlayCanvas.height =
        overlayBackground.height;

    overlayCtx.clearRect(
        0,
        0,
        overlayCanvas.width,
        overlayCanvas.height
    );

    overlayCtx.drawImage(
        overlayBackground,
        0,
        0
    );

    overlayLayers.forEach(
        layer=>{

            overlayCtx.globalAlpha =
                layer.opacity;

            overlayCtx.drawImage(
                layer.image,
                layer.x,
                layer.y,
                layer.width,
                layer.height
            );
        }
    );

    overlayCtx.globalAlpha = 1;

    // Khung chọn vẽ sau cùng để không bị layer phía trên che mất

    const layer =
        overlayLayers[editingLayer];

    if(withHandles && layer){

        overlayCtx.strokeStyle =
            "#00a2ff";

        overlayCtx.lineWidth = 2;

        overlayCtx.strokeRect(
            layer.x,
            layer.y,
            layer.width,
            layer.height
        );

        overlayCtx.fillStyle =
            "#00a2ff";

        overlayCtx.fillRect(
            layer.x + layer.width - 6,
            layer.y + layer.height - 6,
            12,
            12
        );

        overlayCtx.fillStyle =
            "#ff3b30";

        overlayCtx.beginPath();

        overlayCtx.arc(
            layer.x + layer.width,
            layer.y,
            10,
            0,
            Math.PI * 2
        );

        overlayCtx.fill();

        overlayCtx.fillStyle =
            "#ffffff";

        overlayCtx.font =
            "bold 14px sans-serif";

        overlayCtx.textAlign =
            "center";

        overlayCtx.textBaseline =
            "middle";

        overlayCtx.fillText(
            "×",
            layer.x + layer.width,
            layer.y
        );
    }

    applyOverlayZoom();
}

/* ===========================================
LAYER LIST (panel bên phải)
=========================================== */

function highlightLayerItem(){

    overlayLayersList
        .querySelectorAll(".overlay-layer-item")
        .forEach(el=>{

            el.classList.toggle(
                "selected",
                Number(el.dataset.index) === editingLayer
            );
        });
}

function selectLayer(index){

    editingLayer = index;

    selectedLayer = index;

    renderOverlay();

    highlightLayerItem();
}

function removeLayer(index){

    if(
        index < 0 ||
        index >= overlayLayers.length
    ){
        return;
    }

    overlayLayers.splice(index, 1);

    if(editingLayer === index){

        editingLayer = -1;

    }else if(editingLayer > index){

        editingLayer--;
    }

    selectedLayer = editingLayer;

    dragLayer = null;
    resizingLayer = null;

    renderOverlay();

    renderLayersList();

    setStatus("Đã xóa ảnh phụ");
}

// delta = +1: đưa lên trên, -1: đưa xuống dưới

function moveLayer(index, delta){

    const target = index + delta;

    if(
        target < 0 ||
        target >= overlayLayers.length
    ){
        return;
    }

    const current =
        overlayLayers[editingLayer];

    const tmp =
        overlayLayers[index];

    overlayLayers[index] =
        overlayLayers[target];

    overlayLayers[target] = tmp;

    editingLayer =
        current
            ? overlayLayers.indexOf(current)
            : -1;

    selectedLayer = editingLayer;

    renderOverlay();

    renderLayersList();
}

function renderLayersList(){

    overlayLayerCount.textContent =
        overlayLayers.length;

    overlayLayersList.innerHTML = "";

    if(overlayLayers.length === 0){

        const empty =
            document.createElement("div");

        empty.className =
            "overlay-layers-empty";

        empty.textContent =
            "Chưa có layer nào. Kéo ảnh từ danh sách bên trái thả vào khung ghép.";

        overlayLayersList.appendChild(empty);

        return;
    }

    // Layer trên cùng hiển thị đầu danh sách

    for(
        let i = overlayLayers.length - 1;
        i >= 0;
        i--
    ){

        const layer =
            overlayLayers[i];

        const item =
            document.createElement("div");

        item.className =
            "overlay-layer-item";

        item.dataset.index = i;

        if(i === editingLayer){

            item.classList.add("selected");
        }

        item.addEventListener(
            "click",
            ()=>{
                selectLayer(i);
            }
        );

        // Thumbnail

        const thumb =
            document.createElement("img");

        thumb.className =
            "overlay-layer-thumb";

        thumb.src =
            layer.image.src;

        thumb.draggable = false;

        // Tên + độ mờ

        const info =
            document.createElement("div");

        info.className =
            "overlay-layer-info";

        const name =
            document.createElement("div");

        name.className =
            "overlay-layer-name";

        name.textContent =
            layer.name + " ";

        const pct =
            document.createElement("span");

        pct.className =
            "overlay-layer-pct";

        pct.textContent =
            Math.round(layer.opacity * 100) + "%";

        name.appendChild(pct);

        const slider =
            document.createElement("input");

        slider.type = "range";

        slider.min = 5;

        slider.max = 100;

        slider.value =
            Math.round(layer.opacity * 100);

        slider.className =
            "overlay-layer-opacity";

        slider.title = "Độ mờ";

        slider.addEventListener(
            "pointerdown",
            ()=>{

                // Chọn layer nhưng không dựng lại danh sách để không ngắt thao tác kéo

                if(editingLayer !== i){

                    selectLayer(i);
                }
            }
        );

        slider.addEventListener(
            "click",
            e=>{
                e.stopPropagation();
            }
        );

        slider.addEventListener(
            "input",
            ()=>{

                layer.opacity =
                    Number(slider.value) / 100;

                pct.textContent =
                    slider.value + "%";

                renderOverlay();
            }
        );

        info.appendChild(name);

        info.appendChild(slider);

        // Nút thao tác

        const actions =
            document.createElement("div");

        actions.className =
            "overlay-layer-actions";

        const makeBtn = (
            text,
            title,
            className,
            handler
        )=>{

            const btn =
                document.createElement("button");

            btn.textContent = text;

            btn.title = title;

            if(className){

                btn.className = className;
            }

            btn.addEventListener(
                "click",
                e=>{

                    e.stopPropagation();

                    handler();
                }
            );

            return btn;
        };

        actions.appendChild(
            makeBtn(
                "▲",
                "Đưa lên trên",
                "ol-up",
                ()=>moveLayer(i, 1)
            )
        );

        actions.appendChild(
            makeBtn(
                "▼",
                "Đưa xuống dưới",
                "ol-down",
                ()=>moveLayer(i, -1)
            )
        );

        actions.appendChild(
            makeBtn(
                "✖",
                "Xóa layer",
                "ol-remove",
                ()=>removeLayer(i)
            )
        );

        item.appendChild(thumb);

        item.appendChild(info);

        item.appendChild(actions);

        overlayLayersList.appendChild(item);
    }
}

/* ===========================================
DROP ẢNH TỪ SIDEBAR LÊN CANVAS
=========================================== */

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

        const raw =
            e.dataTransfer.getData(
                "image-index"
            );

        // Thả file từ ngoài vào thì không có image-index, bỏ qua

        if(raw === "") return;

        const imageIndex =
            Number(raw);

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

        overlayLayers.push({

            image: img,

            name:
                "Ảnh " + (imageIndex + 1),

            x,

            y,

            width:
                img.width * 0.5,

            height:
                img.height * 0.5,

            opacity: 1
        });

        editingLayer =
            overlayLayers.length - 1;

        selectedLayer = editingLayer;

        renderOverlay();

        renderLayersList();

        setStatus("Đã thêm ảnh phụ");
    }
);

/* ===========================================
KÉO / RESIZE LAYER
=========================================== */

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
                removeLayer(i);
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
                return;
            }

            if(
                mx >= layer.x &&
                mx <= layer.x + layer.width &&
                my >= layer.y &&
                my <= layer.y + layer.height
            ){

                hitLayer = true;

                dragLayer = layer;

                offsetX =
                    mx - layer.x;

                offsetY =
                    my - layer.y;

                // Một lần bấm là chọn layer (hiện khung chỉnh + sáng dòng trong danh sách)

                if(editingLayer !== i){

                    selectLayer(i);
                }

                break;
            }
        }

        // click vùng trống -> bỏ chọn

        if(
            !hitLayer &&
            editingLayer !== -1
        ){

            editingLayer = -1;

            selectedLayer = -1;

            renderOverlay();

            highlightLayerItem();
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

            resizingLayer.width =
                Math.max(
                    20,
                    mx - resizingLayer.x
                );

            resizingLayer.height =
                Math.max(
                    20,
                    my - resizingLayer.y
                );

            renderOverlay();

            return;
        }

        // DRAG
        if(!dragLayer){
            return;
        }

        dragLayer.x =
            mx - offsetX;

        dragLayer.y =
            my - offsetY;

        renderOverlay();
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
ZOOM
Đổi kích thước hiển thị của canvas (không dùng transform)
để khung cuộn và căn giữa đúng ở mọi mức zoom.
=========================================== */

function applyOverlayZoom(){

    overlayCanvas.style.width =
        (overlayCanvas.width * overlayZoom) + "px";

    overlayCanvas.style.height =
        (overlayCanvas.height * overlayZoom) + "px";
}

function setOverlayZoom(percent){

    percent =
        Math.min(
            300,
            Math.max(
                20,
                Math.round(percent)
            )
        );

    overlayZoom = percent / 100;

    overlayZoomRange.value = percent;

    overlayZoomText.textContent =
        percent + "%";

    applyOverlayZoom();
}

overlayZoomRange.addEventListener(
    "input",
    ()=>{
        setOverlayZoom(
            Number(overlayZoomRange.value)
        );
    }
);

overlayFitBtn.addEventListener(
    "click",
    ()=>{

        if(!overlayBackground) return;

        const style =
            getComputedStyle(
                overlayCanvasWrapper
            );

        const availW =
            overlayCanvasWrapper.clientWidth
            - parseFloat(style.paddingLeft)
            - parseFloat(style.paddingRight);

        const availH =
            overlayCanvasWrapper.clientHeight
            - parseFloat(style.paddingTop)
            - parseFloat(style.paddingBottom);

        const fit =
            Math.min(
                availW / overlayCanvas.width,
                availH / overlayCanvas.height
            );

        setOverlayZoom(
            Math.floor(fit * 100)
        );
    }
);

/* ===========================================
DELETE KEY
=========================================== */

document.addEventListener(
    "keydown",
    e=>{

        if(
            e.key !== "Delete" ||
            !isOverlayMode()
        ){
            return;
        }

        const t = e.target;

        if(
            t.tagName === "TEXTAREA" ||
            t.tagName === "SELECT" ||
            (
                t.tagName === "INPUT" &&
                t.type !== "range"
            )
        ){
            return;
        }

        if(
            selectedLayer < 0
        ){
            return;
        }

        removeLayer(selectedLayer);
    }
);
