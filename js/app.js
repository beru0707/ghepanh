/* ===========================================
   APP
=========================================== */

window.addEventListener(

    "load",

    ()=>{

        setStatus(
            "Sẵn sàng"
        );

        updateImageCount();

    }

);


/* ===========================================
   LOAD IMAGE
=========================================== */

async function handleImageUpload(fileList){

    const list = [...fileList];

    if(list.length === 0) return;

    if(typeof addImages === "function"){

        await addImages(list);

    }

    if(typeof buildOverlaySelector === "function"){

        buildOverlaySelector();

    }

        const overlayEl = document.getElementById("overlayWorkspace");

    if(
        overlayEl &&
        !overlayEl.classList.contains("hidden") &&
        files.length > 0 &&
        (!overlayBackground || !files.includes(overlayBackground))
    ){

        overlayBackground = files[0];

        if(typeof renderOverlayLayersList === "function"){

            renderOverlayLayersList();

        }

        if(typeof renderOverlay === "function"){

            renderOverlay();

        }

    }

setStatus("Đã thêm " + list.length + " ảnh");

}

imageInput.addEventListener(

    "change",

    async e=>{

        await handleImageUpload(e.target.files);

        e.target.value = "";

    }

);

const emptyImageInput =
    document.getElementById("emptyImageInput");

if(emptyImageInput){

    emptyImageInput.addEventListener(

        "change",

        async e=>{

            await handleImageUpload(e.target.files);

            e.target.value = "";

        }

    );

}


/* ===========================================
   BUTTON
=========================================== */

cropBtn.addEventListener(

    "click",

    ()=>{

        if(typeof openCropModal === "function"){

            openCropModal();

        } else if(typeof cropAll === "function"){

            cropAll();

        }

    }

);

const resetCropBtn =
    document.getElementById("resetCropBtn");

if(resetCropBtn){

    resetCropBtn.addEventListener(

        "click",

        ()=>{

            if(typeof resetCrop === "function"){

                resetCrop();

            }

        }

    );

}

if(clearAllBtn){

    clearAllBtn.addEventListener(

        "click",

        ()=>{

            if(files.length === 0) return;

            if(confirm(`Xóa toàn bộ ${files.length} ảnh?`)){

                if(typeof clearImages === "function"){

                    clearImages();

                }

            }

        }

    );

}

downloadBtn.addEventListener(

    "click",

    ()=>{

        if(

            typeof exportPNG

            ===

            "function"

        ){

            exportPNG();

        }

    }

);


/* ===========================================
   CHỌN KHUNG LƯỚI (SỐ CỘT)
=========================================== */

colsInput.addEventListener(

    "change",

    ()=>{

        const value = parseInt(colsInput.value, 10);

        if(!value || value<1){

            manualCols = null;

            colsInput.value = "";

        }else{

            manualCols = value;

        }

        if(

            typeof mergeImages

            ===

            "function"

        ){

            mergeImages();

        }

        if(manualCols){

            setStatus("Đã đặt " + manualCols + " cột");

        }

    }

);

autoGridBtn.addEventListener(

    "click",

    ()=>{

        manualCols = null;

        colsInput.value = "";

        if(

            typeof mergeImages

            ===

            "function"

        ){

            mergeImages();

        }

        setStatus("Đã chuyển sang tự động sắp xếp khung");

    }

);


/* ===========================================
   GRID SETTINGS INSPECTOR
=========================================== */

const gridSettingsBtn = document.getElementById("gridSettingsBtn");
const gridSettingsPanel = document.getElementById("gridSettingsPanel");
const gridSettingsCloseBtn = document.getElementById("gridSettingsCloseBtn");
const cellWidthInput = document.getElementById("cellWidthInput");
const cellHeightInput = document.getElementById("cellHeightInput");
const gridGapRange = document.getElementById("gridGapRange");
const gridGapText = document.getElementById("gridGapText");
const cellRadiusRange = document.getElementById("cellRadiusRange");
const cellRadiusText = document.getElementById("cellRadiusText");
const fitModeGroup = document.getElementById("fitModeGroup");
const bgSwatches = document.getElementById("bgSwatches");
const gridBgColorInput = document.getElementById("gridBgColorInput");
const resetGridSettingsBtn = document.getElementById("resetGridSettingsBtn");

function toggleGridSettings(forceOpen){
    if(!gridSettingsPanel) return;
    const willOpen = typeof forceOpen === "boolean"
        ? forceOpen
        : gridSettingsPanel.classList.contains("hidden");
    gridSettingsPanel.classList.toggle("hidden", !willOpen);
    if(gridSettingsBtn) gridSettingsBtn.classList.toggle("active", willOpen);
}

if(gridSettingsBtn){
    gridSettingsBtn.addEventListener("click", ()=>toggleGridSettings());
}
if(gridSettingsCloseBtn){
    gridSettingsCloseBtn.addEventListener("click", ()=>toggleGridSettings(false));
}

function applyGridSettingsAndMerge(){
    if(typeof mergeImages === "function"){
        mergeImages();
    }
}

if(cellWidthInput){
    cellWidthInput.addEventListener("change", ()=>{
        cellWidth = Math.max(40, Math.min(2000, Number(cellWidthInput.value) || 200));
        cellWidthInput.value = cellWidth;
        applyGridSettingsAndMerge();
    });
}

if(cellHeightInput){
    cellHeightInput.addEventListener("change", ()=>{
        cellHeight = Math.max(40, Math.min(2000, Number(cellHeightInput.value) || 300));
        cellHeightInput.value = cellHeight;
        applyGridSettingsAndMerge();
    });
}

if(gridGapRange){
    gridGapRange.addEventListener("input", ()=>{
        gridGap = Number(gridGapRange.value) || 0;
        if(gridGapText) gridGapText.textContent = gridGap + "px";
        applyGridSettingsAndMerge();
    });
}

if(cellRadiusRange){
    cellRadiusRange.addEventListener("input", ()=>{
        cellRadius = Number(cellRadiusRange.value) || 0;
        if(cellRadiusText) cellRadiusText.textContent = cellRadius + "px";
        applyGridSettingsAndMerge();
    });
}

if(fitModeGroup){
    fitModeGroup.addEventListener("click", e=>{
        const btn = e.target.closest("[data-fit]");
        if(!btn) return;
        fitModeGroup.querySelectorAll(".seg-btn").forEach(b=>b.classList.remove("active"));
        btn.classList.add("active");
        gridFitMode = btn.dataset.fit;
        applyGridSettingsAndMerge();
    });
}

if(bgSwatches){
    bgSwatches.addEventListener("click", e=>{
        const btn = e.target.closest("[data-bg]");
        if(!btn) return;
        bgSwatches.querySelectorAll(".swatch-btn, .swatch-picker").forEach(b=>b.classList.remove("active"));
        btn.classList.add("active");
        gridBgColor = btn.dataset.bg;
        applyGridSettingsAndMerge();
    });
}

if(gridBgColorInput){
    gridBgColorInput.addEventListener("input", ()=>{
        gridBgColor = gridBgColorInput.value;
        if(bgSwatches){
            bgSwatches.querySelectorAll(".swatch-btn, .swatch-picker").forEach(b=>b.classList.remove("active"));
            const pickerLabel = gridBgColorInput.closest(".swatch-picker");
            if(pickerLabel){
                pickerLabel.classList.add("active");
                pickerLabel.style.background = gridBgColor;
            }
        }
        applyGridSettingsAndMerge();
    });
}

if(resetGridSettingsBtn){
    resetGridSettingsBtn.addEventListener("click", ()=>{
        cellWidth = 200;
        cellHeight = 300;
        gridGap = 0;
        cellRadius = 0;
        gridFitMode = "contain";
        gridBgColor = "#ffffff";

        if(cellWidthInput) cellWidthInput.value = 200;
        if(cellHeightInput) cellHeightInput.value = 300;
        if(gridGapRange) gridGapRange.value = 0;
        if(gridGapText) gridGapText.textContent = "0px";
        if(cellRadiusRange) cellRadiusRange.value = 0;
        if(cellRadiusText) cellRadiusText.textContent = "0px";

        if(fitModeGroup){
            fitModeGroup.querySelectorAll(".seg-btn").forEach(b=>{
                b.classList.toggle("active", b.dataset.fit === "contain");
            });
        }
        if(bgSwatches){
            bgSwatches.querySelectorAll(".swatch-btn, .swatch-picker").forEach(b=>{
                b.classList.toggle("active", b.dataset.bg === "#ffffff");
            });
        }

        applyGridSettingsAndMerge();
        if(typeof showToast === "function"){
            showToast("Đã khôi phục cài đặt lưới mặc định", "info");
        }
    });
}


/* ===========================================
   SHORTCUT
=========================================== */

document.addEventListener(

    "keydown",

    e=>{

        if(

            e.ctrlKey

            &&

            e.key.toLowerCase()==="s"

        ){

            e.preventDefault();

            const overlayEl = document.getElementById("overlayWorkspace");

            if(overlayEl && !overlayEl.classList.contains("hidden")){

                const btn = document.getElementById("overlayExportBtn");

                if(btn) btn.click();

                return;

            }

            if(

                typeof exportPNG

                ===

                "function"

            ){

                exportPNG();

            }

        }

    }

);


/* ===========================================
   NÚT TỰ ĐỘNG (↺) CHỈ HIỆN KHI ĐÃ ĐẶT SỐ CỘT THỦ CÔNG
=========================================== */

function updateAutoGridBtn(){

    if(autoGridBtn){

        autoGridBtn.hidden = (manualCols === null);

    }

}

colsInput.addEventListener("change", updateAutoGridBtn);

autoGridBtn.addEventListener("click", updateAutoGridBtn);

updateAutoGridBtn();
