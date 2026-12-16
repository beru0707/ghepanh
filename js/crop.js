/* ===========================================
   CROP
=========================================== */

let cropRect = {

    x: 60,

    y: 346,

    w: 263,

    h: 395

};


/* ===========================================
   SET CROP
=========================================== */

function setCropRect(x, y, w, h){

    cropRect.x = x;

    cropRect.y = y;

    cropRect.w = w;

    cropRect.h = h;

}


/* ===========================================
   RESET
=========================================== */

/* Nút "↩ Ảnh gốc" chỉ hiện khi đang có ảnh đã crop */

function updateResetCropBtn(){

    const btn = document.getElementById("resetCropBtn");

    if(btn){

        btn.hidden = croppedImages.length === 0;

    }

}


function resetCrop(){

    croppedImages = [];

    if(typeof mergeImages==="function"){

        mergeImages();

    }

    setStatus("Đã khôi phục ảnh gốc");

}


/* ===========================================
   CROP ALL
=========================================== */

function cropAll(){

    if(files.length===0){

        if(typeof showToast==="function"){

            showToast("Chưa có ảnh để crop.", "error");

        }

        setStatus("Chưa có ảnh để crop");

        return;

    }

    croppedImages=[];

    let skipped=0;

    files.forEach(img=>{

        if(

            img.width<cropRect.x+cropRect.w ||

            img.height<cropRect.y+cropRect.h

        ){

            skipped++;

            return;

        }

        const canvas=document.createElement("canvas");

        canvas.width=cropRect.w;

        canvas.height=cropRect.h;

        const ctx=canvas.getContext("2d");

        ctx.drawImage(

            img,

            cropRect.x,

            cropRect.y,

            cropRect.w,

            cropRect.h,

            0,

            0,

            cropRect.w,

            cropRect.h

        );

        croppedImages.push(canvas);

    });

    if(typeof mergeImages==="function"){

        mergeImages();

    }

    setStatus(

        "Đã crop "

        +

        croppedImages.length

        +

        " ảnh"

    );

    if(skipped>0){

        console.warn(

            skipped,

            "ảnh bị bỏ qua."

        );

    }

}


/* ===========================================
   CROP ONE
=========================================== */

function cropSingle(index){

    if(

        index<0 ||

        index>=files.length

    ){

        return null;

    }

    const img=files[index];

    if(

        img.width<cropRect.x+cropRect.w ||

        img.height<cropRect.y+cropRect.h

    ){

        return null;

    }

    const canvas=document.createElement("canvas");

    canvas.width=cropRect.w;

    canvas.height=cropRect.h;

    const ctx=canvas.getContext("2d");

    ctx.drawImage(

        img,

        cropRect.x,

        cropRect.y,

        cropRect.w,

        cropRect.h,

        0,

        0,

        cropRect.w,

        cropRect.h

    );

    return canvas;

}


/* ===========================================
   AUTO CROP
=========================================== */

function autoCrop(){

    croppedImages=[];

    files.forEach((img,index)=>{

        const c=cropSingle(index);

        if(c){

            croppedImages.push(c);

        }

    });

    mergeImages();

}


/* ===========================================
   CHANGE CROP
=========================================== */

function updateCrop(

    x,

    y,

    w,

    h

){

    cropRect.x=x;

    cropRect.y=y;

    cropRect.w=w;

    cropRect.h=h;

    autoCrop();

}


/* ===========================================
   GET RECT
=========================================== */

function getCropRect(){

    return{

        x:cropRect.x,

        y:cropRect.y,

        width:cropRect.w,

        height:cropRect.h

    };

}


/* ===========================================
   EXPORT CROP
=========================================== */

window.cropAPI={

    cropAll,

    cropSingle,

    resetCrop,

    autoCrop,

    updateCrop,

    getCropRect

};


/* ===========================================
   INTERACTIVE CROP MODAL
=========================================== */

const cropModal = document.getElementById("cropModal");
const cropModalCloseBtn = document.getElementById("cropModalCloseBtn");
const cropCancelBtn = document.getElementById("cropCancelBtn");
const cropApplyAllBtn = document.getElementById("cropApplyAllBtn");
const cropPreviewImg = document.getElementById("cropPreviewImg");
const cropBox = document.getElementById("cropBox");
const cropPresets = document.getElementById("cropPresets");
const cropXInput = document.getElementById("cropXInput");
const cropYInput = document.getElementById("cropYInput");
const cropWInput = document.getElementById("cropWInput");
const cropHInput = document.getElementById("cropHInput");
const cropImageInfo = document.getElementById("cropImageInfo");

let cropRefImg = null;
let draftCrop = { x: 0, y: 0, w: 100, h: 100 };
let cropAspectRatio = null;
let cropDragState = null;

function getCropScale(){
    if(!cropRefImg || !cropPreviewImg.clientWidth) return 1;
    return cropPreviewImg.clientWidth / cropRefImg.width;
}

function clampDraftCrop(){
    if(!cropRefImg) return;
    const maxW = cropRefImg.width;
    const maxH = cropRefImg.height;
    draftCrop.w = Math.max(10, Math.min(Math.round(draftCrop.w), maxW));
    draftCrop.h = Math.max(10, Math.min(Math.round(draftCrop.h), maxH));
    draftCrop.x = Math.max(0, Math.min(Math.round(draftCrop.x), maxW - draftCrop.w));
    draftCrop.y = Math.max(0, Math.min(Math.round(draftCrop.y), maxH - draftCrop.h));
}

function syncCropModalUI(){
    if(!cropRefImg) return;
    clampDraftCrop();
    const scale = getCropScale();

    cropBox.style.left = (draftCrop.x * scale) + "px";
    cropBox.style.top = (draftCrop.y * scale) + "px";
    cropBox.style.width = (draftCrop.w * scale) + "px";
    cropBox.style.height = (draftCrop.h * scale) + "px";

    cropXInput.value = draftCrop.x;
    cropYInput.value = draftCrop.y;
    cropWInput.value = draftCrop.w;
    cropHInput.value = draftCrop.h;
}

function openCropModal(){
    if(files.length === 0){
        if(typeof showToast === "function"){
            showToast("Chưa có ảnh để crop.", "error");
        }
        setStatus("Chưa có ảnh để crop");
        return;
    }

    cropRefImg = (selectedIndex >= 0 && selectedIndex < files.length)
        ? files[selectedIndex]
        : files[0];

    const fitsCurrent =
        cropRect.x + cropRect.w <= cropRefImg.width &&
        cropRect.y + cropRect.h <= cropRefImg.height &&
        cropRect.w >= 10 &&
        cropRect.h >= 10;

    if(fitsCurrent){
        draftCrop = { ...cropRect };
    } else {
        const w = Math.round(cropRefImg.width * 0.8);
        const h = Math.round(cropRefImg.height * 0.8);
        draftCrop = {
            x: Math.round((cropRefImg.width - w) / 2),
            y: Math.round((cropRefImg.height - h) / 2),
            w,
            h
        };
    }

    if(cropImageInfo){
        cropImageInfo.textContent =
            `Ảnh mẫu: ${cropRefImg.width} × ${cropRefImg.height} px • Sẽ áp dụng cho ${files.length} ảnh.`;
    }

    cropPreviewImg.src = cropRefImg.src;
    cropModal.classList.remove("hidden");

    requestAnimationFrame(()=>{
        syncCropModalUI();
    });
}

function closeCropModal(){
    cropModal.classList.add("hidden");
    cropDragState = null;
}

if(cropPreviewImg){
    cropPreviewImg.addEventListener("load", syncCropModalUI);
}

window.addEventListener("resize", ()=>{
    if(cropModal && !cropModal.classList.contains("hidden")){
        syncCropModalUI();
    }
});

if(cropModalCloseBtn) cropModalCloseBtn.addEventListener("click", closeCropModal);
if(cropCancelBtn) cropCancelBtn.addEventListener("click", closeCropModal);

if(cropModal){
    cropModal.addEventListener("click", e=>{
        if(e.target === cropModal){
            closeCropModal();
        }
    });
}

if(cropApplyAllBtn){
    cropApplyAllBtn.addEventListener("click", ()=>{
        clampDraftCrop();
        setCropRect(draftCrop.x, draftCrop.y, draftCrop.w, draftCrop.h);
        closeCropModal();
        cropAll();
        if(typeof showToast === "function"){
            showToast(`Đã cắt theo khung ${draftCrop.w}×${draftCrop.h} px`, "success");
        }
    });
}

if(cropPresets){
    cropPresets.addEventListener("click", e=>{
        const btn = e.target.closest("[data-ratio]");
        if(!btn || !cropRefImg) return;

        cropPresets.querySelectorAll(".seg-btn").forEach(b=>b.classList.remove("active"));
        btn.classList.add("active");

        const val = btn.dataset.ratio;
        if(val === "free"){
            cropAspectRatio = null;
            return;
        }

        const [rw, rh] = val.split(":").map(Number);
        cropAspectRatio = rw / rh;

        let newW = Math.round(cropRefImg.width * 0.8);
        let newH = Math.round(newW / cropAspectRatio);
        if(newH > cropRefImg.height * 0.85){
            newH = Math.round(cropRefImg.height * 0.85);
            newW = Math.round(newH * cropAspectRatio);
        }

        draftCrop = {
            x: Math.round((cropRefImg.width - newW) / 2),
            y: Math.round((cropRefImg.height - newH) / 2),
            w: newW,
            h: newH
        };
        syncCropModalUI();
    });
}

[cropXInput, cropYInput, cropWInput, cropHInput].forEach(input=>{
    if(!input) return;
    input.addEventListener("change", ()=>{
        draftCrop.x = Number(cropXInput.value) || 0;
        draftCrop.y = Number(cropYInput.value) || 0;
        draftCrop.w = Number(cropWInput.value) || 10;
        draftCrop.h = Number(cropHInput.value) || 10;
        syncCropModalUI();
    });
});

if(cropBox){
    cropBox.addEventListener("mousedown", e=>{
        e.preventDefault();
        const handleEl = e.target.closest("[data-handle]");
        cropDragState = {
            mode: handleEl ? handleEl.dataset.handle : "move",
            startX: e.clientX,
            startY: e.clientY,
            startRect: { ...draftCrop }
        };
    });
}

window.addEventListener("mousemove", e=>{
    if(!cropDragState || !cropRefImg) return;
    const scale = getCropScale();
    if(!scale) return;

    const dx = (e.clientX - cropDragState.startX) / scale;
    const dy = (e.clientY - cropDragState.startY) / scale;
    const s = cropDragState.startRect;

    if(cropDragState.mode === "move"){
        draftCrop.x = s.x + dx;
        draftCrop.y = s.y + dy;
    } else {
        let nx = s.x;
        let ny = s.y;
        let nw = s.w;
        let nh = s.h;

        if(cropDragState.mode.includes("e")) nw = s.w + dx;
        if(cropDragState.mode.includes("s")) nh = s.h + dy;
        if(cropDragState.mode.includes("w")){
            nw = s.w - dx;
            nx = s.x + dx;
        }
        if(cropDragState.mode.includes("n")){
            nh = s.h - dy;
            ny = s.y + dy;
        }

        if(nw < 10){
            if(cropDragState.mode.includes("w")) nx = s.x + s.w - 10;
            nw = 10;
        }
        if(nh < 10){
            if(cropDragState.mode.includes("n")) ny = s.y + s.h - 10;
            nh = 10;
        }

        if(cropAspectRatio){
            nh = nw / cropAspectRatio;
            if(cropDragState.mode.includes("n")){
                ny = s.y + s.h - nh;
            }
        }

        draftCrop = { x: nx, y: ny, w: nw, h: nh };
    }

    syncCropModalUI();
});

window.addEventListener("mouseup", ()=>{
    cropDragState = null;
});

document.addEventListener("keydown", e=>{
    if(e.key === "Escape" && cropModal && !cropModal.classList.contains("hidden")){
        closeCropModal();
    }
});

window.cropAPI.openCropModal = openCropModal;