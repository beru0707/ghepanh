/* ===========================================
   GLOBAL DATA
=========================================== */

const files = [];

let croppedImages = [];

let mergedCanvas = null;

let zoom = 1;

let cellWidth = 200;

let cellHeight = 300;

let gridGap = 0;

let cellRadius = 0;

let gridFitMode = "contain"; // "contain" | "cover"

let gridBgColor = "#ffffff"; // hex color | "transparent"

let previewImages = [];

let selectedIndex = -1;

let manualCols = null; // null = tự động tính khung lưới; số nguyên = người dùng chỉ định


/* ===========================================
   DOM
=========================================== */

const imageInput =
    document.getElementById("imageInput");

const sidebar =
    document.getElementById("sidebar");

const preview =
    document.getElementById("preview");

const cropBtn =
    document.getElementById("cropBtn");

const downloadBtn =
    document.getElementById("downloadBtn");

const zoomRange =
    document.getElementById("zoomRange");

const zoomText =
    document.getElementById("zoomText");

const imageCount =
    document.getElementById("imageCount");

const statusText =
    document.getElementById("statusText");

const colsInput =
    document.getElementById("colsInput");

const autoGridBtn =
    document.getElementById("autoGridBtn");

const outputInfo =
    document.getElementById("outputInfo");

const clearAllBtn =
    document.getElementById("clearAllBtn");

const previewEmptyState =
    document.getElementById("previewEmptyState");

const toastContainer =
    document.getElementById("toastContainer");


/* ===========================================
   STATUS & TOAST
=========================================== */

function setStatus(text){

    statusText.textContent = text;

}

function setOutputInfo(text){

    if(outputInfo){

        outputInfo.textContent = text;

    }

}

function showToast(message, type = "info"){

    if(!toastContainer) return;

    const toast = document.createElement("div");

    toast.className = "toast toast-" + type;

    toast.textContent = message;

    toastContainer.appendChild(toast);

    setTimeout(()=>{

        toast.remove();

    }, 2800);

}


/* ===========================================
   IMAGE COUNT
=========================================== */

/* Thanh Zoom nổi: chỉ hiện ở chế độ Ghép lưới và khi đã có ảnh */

function updateGridZoomVisibility(){

    const pill = document.getElementById("gridZoomControls");

    if(!pill) return;

    const overlayEl = document.getElementById("overlayWorkspace");

    const overlayOpen = !!overlayEl && !overlayEl.classList.contains("hidden");

    pill.classList.toggle("hidden", files.length === 0 || overlayOpen);

}

function updateImageCount(){

    imageCount.textContent =
        `${files.length} ảnh`;

    if(clearAllBtn){

        clearAllBtn.hidden = files.length === 0;

    }

    const zipBtn = document.getElementById("downloadZipBtn");

    if(zipBtn){

        zipBtn.hidden = files.length === 0;

    }

    if(previewEmptyState){

        previewEmptyState.classList.toggle("hidden", files.length > 0);

    }


    updateGridZoomVisibility();

}


/* ===========================================
   CLEAR PREVIEW
=========================================== */

function clearPreview(){

    const ctx =
        preview.getContext("2d");

    ctx.clearRect(
        0,
        0,
        preview.width,
        preview.height
    );

}


/* ===========================================
   GRID
=========================================== */

function getGrid(count){

    if(count<=0){

        return { cols: 1, rows: 1 };

    }

    // Người dùng đã tự chọn số cột -> giữ nguyên số cột,

    // chỉ tự tính số dòng cần thiết (có thể dư ô trống ở dòng cuối).

    if(manualCols && manualCols>0){

        const cols = manualCols;

        const rows =
            Math.ceil(
                count / cols
            );

        return {

            cols,

            rows

        };

    }

    if(count<=4){

        // 1 -> 1x1, 2 -> 2x1, 3 -> 3x1, 4 -> 2x2

        if(count===4){

            return { cols: 2, rows: 2 };

        }

        return { cols: count, rows: 1 };

    }

    // Tìm cách chia "khít" (cols * rows === count),

    // luôn ưu tiên cols >= rows (dáng ngang), và trong các lựa chọn

    // hợp lệ thì chọn cặp gần vuông nhất.

    let best = null;

    for(let rows=1; rows<=Math.floor(Math.sqrt(count)); rows++){

        if(count % rows !== 0) continue;

        const cols = count / rows;

        if(!best || (cols - rows) < (best.cols - best.rows)){

            best = { cols, rows };

        }

    }

    if(best){

        return best;

    }

    // Số nguyên tố / không chia khít được -> bù thêm ô trống,

    // vẫn ưu tiên dáng gần vuông, ngang hơn dọc.

    const cols =
        Math.ceil(
            Math.sqrt(count)
        );

    const rows =
        Math.ceil(
            count / cols
        );

    return {

        cols,

        rows

    };

}


/* ===========================================
   SWAP
=========================================== */

function swapImages(a,b){

    const tmp =
        files[a];

    files[a] =
        files[b];

    files[b] =
        tmp;

}


/* ===========================================
   REMOVE
=========================================== */

function removeImage(index){

    files.splice(index,1);

    updateImageCount();

}


/* ===========================================
   ZOOM
=========================================== */

function setGridZoom(percent){

    const clamped = Math.max(20, Math.min(300, Math.round(percent)));

    zoom = clamped / 100;

    zoomRange.value = clamped;

    zoomText.textContent = clamped + "%";

    if(typeof renderPreview === "function"){

        renderPreview();

    }

}

zoomRange.addEventListener(

    "input",

    ()=>{

        setGridZoom(Number(zoomRange.value));

    }

);

const zoomFitBtn = document.getElementById("zoomFitBtn");
const zoom100Btn = document.getElementById("zoom100Btn");

if(zoom100Btn){

    zoom100Btn.addEventListener("click", ()=>setGridZoom(100));

}

if(zoomFitBtn){

    zoomFitBtn.addEventListener("click", ()=>{

        const wrapper = document.getElementById("previewWrapper");

        if(!wrapper || !mergedCanvas) return;

        const availW = Math.max(100, wrapper.clientWidth - 64);

        const availH = Math.max(100, wrapper.clientHeight - 64);

        const fitRatio = Math.min(availW / mergedCanvas.width, availH / mergedCanvas.height);

        setGridZoom(fitRatio * 100);

    });

}

const gridPreviewWrap = document.getElementById("previewWrapper");

if(gridPreviewWrap){

    gridPreviewWrap.addEventListener("wheel", e=>{

        if(!e.ctrlKey || !mergedCanvas) return;

        e.preventDefault();

        const delta = e.deltaY < 0 ? 10 : -10;

        setGridZoom(Number(zoomRange.value) + delta);

    }, { passive: false });

}


/* ===========================================
   PREVIEW IMAGE INFO
=========================================== */

function addPreviewInfo(

    x,

    y,

    w,

    h,

    image

){

    previewImages.push({

        x,

        y,

        w,

        h,

        image

    });

}

function clearPreviewInfo(){

    previewImages = [];

}
