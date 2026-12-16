/* ===========================================
   EXPORT PNG
=========================================== */

function downloadCanvas(canvas, doneMessage){

    canvas.toBlob(

        blob=>{

            if(!blob){

                setStatus("Lỗi khi xuất ảnh");

                return;

            }

            const url = URL.createObjectURL(blob);

            const a = document.createElement("a");

            a.href = url;

            a.download = "merged-" + Date.now() + ".png";

            document.body.appendChild(a);

            a.click();

            document.body.removeChild(a);

            URL.revokeObjectURL(url);

            setStatus(doneMessage);

        },

        "image/png"

    );

}


/* Một nút xuất duy nhất: tự chọn canvas theo chế độ đang mở */

function exportPNG(){

    if(
        typeof isOverlayMode==="function" &&
        isOverlayMode()
    ){

        if(!overlayBackground){

            alert("Chưa có ảnh nền để xuất. Hãy thêm ảnh trước.");

            return;

        }

        // Vẽ lại không kèm khung chọn / nút xóa để file xuất sạch,
        // toBlob chụp bitmap ngay lúc gọi nên vẽ lại khung sau đó là an toàn.

        renderOverlay(false);

        downloadCanvas(overlayCanvas, "Đã lưu file PNG (ghép chồng)");

        renderOverlay(true);

        return;

    }

    if(!mergedCanvas){

        alert("Chưa có ảnh để xuất. Hãy thêm ảnh trước.");

        return;

    }

    downloadCanvas(mergedCanvas, "Đã lưu file PNG");

}


/* ===========================================
   EXPORT
=========================================== */

window.exportAPI = {

    exportPNG

};
