/* ===========================================
   MERGE
=========================================== */

function getMergeSource(){

    if(croppedImages.length>0){

        return croppedImages;

    }

    return files;

}


/* ===========================================
   MERGE IMAGES
=========================================== */

function mergeImages(){

    const source = getMergeSource();

    clearPreviewInfo();

    if(source.length===0){

        mergedCanvas = null;

        if(typeof renderPreview==="function"){

            renderPreview();

        }

        if(typeof setOutputInfo==="function"){

            setOutputInfo("");

        }

        if(typeof updateResetCropBtn==="function"){

            updateResetCropBtn();

        }


        setStatus("Chưa có ảnh để ghép");

        return;

    }

    const { cols, rows } = getGrid(source.length);

    const gap = Math.max(0, gridGap || 0);

    const canvas = document.createElement("canvas");

    canvas.width = cols * cellWidth + (cols + 1) * gap;

    canvas.height = rows * cellHeight + (rows + 1) * gap;

    const ctx = canvas.getContext("2d");

    if(gridBgColor !== "transparent"){

        ctx.fillStyle = gridBgColor || "#ffffff";

        ctx.fillRect(0, 0, canvas.width, canvas.height);

    }

    source.forEach((img, index)=>{

        const col = index % cols;

        const row = Math.floor(index / cols);

        const x = gap + col * (cellWidth + gap);

        const y = gap + row * (cellHeight + gap);

        drawCellImage(ctx, img, x, y, cellWidth, cellHeight);

        addPreviewInfo(x, y, cellWidth, cellHeight, img);

    });

    mergedCanvas = canvas;

    if(typeof renderPreview==="function"){

        renderPreview();

    }

    if(typeof setOutputInfo==="function"){

        setOutputInfo(`${cols}×${rows} • ${canvas.width}×${canvas.height} px`);

    }

    if(typeof updateResetCropBtn==="function"){

        updateResetCropBtn();

    }


    setStatus("Đã ghép " + source.length + " ảnh");

}


/* ===========================================
   DRAW CELL IMAGE (contain / cover + bo góc)
=========================================== */

function drawCellImage(ctx, img, x, y, w, h){

    const radius = Math.min(cellRadius || 0, w / 2, h / 2);

    ctx.save();

    if(radius > 0){

        ctx.beginPath();

        ctx.roundRect(x, y, w, h, radius);

        ctx.clip();

    }else if(gridFitMode === "cover"){

        ctx.beginPath();

        ctx.rect(x, y, w, h);

        ctx.clip();

    }

    if(gridFitMode === "cover"){

        const ratio = Math.max(w / img.width, h / img.height);

        const drawW = img.width * ratio;

        const drawH = img.height * ratio;

        const offsetX = x + (w - drawW) / 2;

        const offsetY = y + (h - drawH) / 2;

        ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

    }else{

        drawFitted(ctx, img, x, y, w, h);

    }

    ctx.restore();

}

/* ===========================================
   DRAW FITTED (giữ tỉ lệ, căn giữa trong cell)
=========================================== */

function drawFitted(ctx, img, x, y, w, h){

    const ratio = Math.min(

        w / img.width,

        h / img.height

    );

    const drawW = img.width * ratio;

    const drawH = img.height * ratio;

    const offsetX = x + (w - drawW) / 2;

    const offsetY = y + (h - drawH) / 2;

    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

}


/* ===========================================
   EXPORT
=========================================== */

window.mergeAPI = {

    mergeImages,

    getMergeSource

};
