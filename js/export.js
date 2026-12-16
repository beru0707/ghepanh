/* ===========================================
   EXPORT (PNG / JPEG / WebP)
=========================================== */

const exportModal = document.getElementById("exportModal");
const exportModalCloseBtn = document.getElementById("exportModalCloseBtn");
const exportCancelBtn = document.getElementById("exportCancelBtn");
const exportConfirmBtn = document.getElementById("exportConfirmBtn");
const exportFilenameInput = document.getElementById("exportFilenameInput");
const exportFormatGroup = document.getElementById("exportFormatGroup");
const exportQualityGroup = document.getElementById("exportQualityGroup");
const exportQualityRange = document.getElementById("exportQualityRange");
const exportQualityText = document.getElementById("exportQualityText");
const exportDimensionsInfo = document.getElementById("exportDimensionsInfo");

let exportTargetMode = "grid"; // "grid" | "overlay"
let exportMimeType = "image/png";

function getExportSourceCanvas(){
    if(exportTargetMode === "overlay"){
        if(typeof buildCleanOverlayCanvas === "function"){
            return buildCleanOverlayCanvas();
        }
        return null;
    }
    return mergedCanvas;
}

function openExportModal(mode = "grid"){
    exportTargetMode = mode;
    const canvas = getExportSourceCanvas();

    if(!canvas){
        if(typeof showToast === "function"){
            showToast("Chưa có ảnh để xuất. Hãy thêm ảnh trước.", "error");
        }
        setStatus("Chưa có ảnh để xuất");
        return;
    }

    if(exportFilenameInput){
        const prefix = mode === "overlay" ? "overlay-" : "merged-";
        exportFilenameInput.value = prefix + Date.now();
    }

    if(exportDimensionsInfo){
        exportDimensionsInfo.textContent = `Kích thước đầu ra: ${canvas.width} × ${canvas.height} px`;
    }

    if(exportModal){
        exportModal.classList.remove("hidden");
    }
}

function closeExportModal(){
    if(exportModal){
        exportModal.classList.add("hidden");
    }
}

function downloadCanvasWithOptions(canvas, filename, mimeType, quality){
    let outCanvas = canvas;

    // JPEG không hỗ trợ kênh alpha -> lót nền trắng nếu cần
    if(mimeType === "image/jpeg"){
        const tmp = document.createElement("canvas");
        tmp.width = canvas.width;
        tmp.height = canvas.height;
        const ctx = tmp.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, tmp.width, tmp.height);
        ctx.drawImage(canvas, 0, 0);
        outCanvas = tmp;
    }

    const extMap = {
        "image/png": "png",
        "image/jpeg": "jpg",
        "image/webp": "webp"
    };
    const ext = extMap[mimeType] || "png";
    const safeName = (filename || "image").replace(/[\\/:*?"<>|]/g, "_");

    outCanvas.toBlob(
        blob=>{
            if(!blob){
                setStatus("Lỗi khi xuất ảnh");
                return;
            }

            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `${safeName}.${ext}`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            setStatus(`Đã lưu file ${ext.toUpperCase()}`);
            if(typeof showToast === "function"){
                showToast(`Đã lưu ${safeName}.${ext}`, "success");
            }
        },
        mimeType,
        quality
    );
}

function exportPNG(){
    openExportModal("grid");
}

if(exportModalCloseBtn) exportModalCloseBtn.addEventListener("click", closeExportModal);
if(exportCancelBtn) exportCancelBtn.addEventListener("click", closeExportModal);

if(exportModal){
    exportModal.addEventListener("click", e=>{
        if(e.target === exportModal) closeExportModal();
    });
}

if(exportFormatGroup){
    exportFormatGroup.addEventListener("click", e=>{
        const btn = e.target.closest("[data-format]");
        if(!btn) return;
        exportFormatGroup.querySelectorAll(".seg-btn").forEach(b=>b.classList.remove("active"));
        btn.classList.add("active");
        exportMimeType = btn.dataset.format;

        if(exportQualityGroup){
            exportQualityGroup.classList.toggle("hidden", exportMimeType === "image/png");
        }
    });
}

if(exportQualityRange){
    exportQualityRange.addEventListener("input", ()=>{
        if(exportQualityText){
            exportQualityText.textContent = exportQualityRange.value + "%";
        }
    });
}

if(exportConfirmBtn){
    exportConfirmBtn.addEventListener("click", ()=>{
        const canvas = getExportSourceCanvas();
        if(!canvas){
            closeExportModal();
            return;
        }
        const filename = exportFilenameInput ? exportFilenameInput.value.trim() : "";
        const quality = exportQualityRange ? Number(exportQualityRange.value) / 100 : 0.92;
        closeExportModal();
        downloadCanvasWithOptions(canvas, filename, exportMimeType, quality);
    });
}

document.addEventListener("keydown", e=>{
    if(e.key === "Escape" && exportModal && !exportModal.classList.contains("hidden")){
        closeExportModal();
    }
});


/* ===========================================
   EXPORT
=========================================== */

window.exportAPI = {

    exportPNG,

    openExportModal

};
