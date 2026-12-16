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
OPEN
=========================================== */

function openOverlay(){

    previewWrapper.classList.add(
        "hidden"
    );

    overlayWorkspace.classList.remove(
        "hidden"
    );

    buildOverlaySelector();

    if(
        !overlayBackground &&
        files.length > 0
    ){
        overlayBackground =
            files[0];
    }

    renderOverlay();
}

overlayBtn.addEventListener(
    "click",
    openOverlay
);

/* ===========================================
CLOSE
=========================================== */

overlayCloseBtn.addEventListener(
    "click",
    ()=>{
        overlayWorkspace.classList.add(
            "hidden"
        );

        previewWrapper.classList.remove(
            "hidden"
        );
    }
);

/* ===========================================
BACKGROUND
=========================================== */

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

function renderOverlay(){

    if(!overlayBackground)
        return;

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
        (layer,index)=>{

            overlayCtx.globalAlpha =
                layer.opacity;

            overlayCtx.drawImage(
                layer.image,
                layer.x,
                layer.y,
                layer.width,
                layer.height
            );

            overlayCtx.strokeStyle =
                "#00a2ff";

            overlayCtx.lineWidth = 2;

            if(index === editingLayer){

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

                overlayCtx.fillText(
                    "×",
                    layer.x + layer.width - 3,
                    layer.y + 4
                );
            }
        }
    );

    overlayCtx.globalAlpha = 1;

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

        overlayLayers.push({

            image: img,

            x,

            y,

            width:
                img.width * 0.5,

            height:
                img.height * 0.5,

            opacity: 1
        });

        renderOverlay();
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

                break;
            }
        }

        // click vùng trống
        if(!hitLayer){

            editingLayer = -1;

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
EXPORT
=========================================== */

overlayExportBtn.addEventListener(
    "click",
    ()=>{

        const a =
            document.createElement(
                "a"
            );

        a.href =
            overlayCanvas.toDataURL(
                "image/png"
            );

        a.download = 
            "merged-" + Date.now() + ".png";

        a.click();
    }
);

/* ===========================================
ZOOM
=========================================== */

function applyOverlayZoom(){

    overlayCanvas.style.transform =
        `scale(${overlayZoom})`;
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

        renderOverlay();
    }
);

overlayZoomRange.addEventListener(
    "input",
    ()=>{
        overlayZoom =
            overlayZoomRange.value / 100;

        overlayZoomText.textContent =
            overlayZoomRange.value + "%";

        applyOverlayZoom();
    }
);
