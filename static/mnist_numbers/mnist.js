

const canvas = document.getElementById("num_canvas");
const ctx = canvas.getContext("2d", { willReadFrequently: true });

const tmpCanvas = document.getElementById("tmpCanvas");
const tmpctx = tmpCanvas.getContext("2d", { willReadFrequently: true });


let drawing = false;

const WIDTH = canvas.width;
const HEIGHT = canvas.height;

ctx.strokeStyle = "white";
ctx.lineWidth = 20;
ctx.lineCap = "round";


canvas.addEventListener("mousedown", e => {
    drawing = true;
    ctx.beginPath();
    ctx.moveTo(e.offsetX, e.offsetY);
})

canvas.addEventListener("mousemove", e => {
    if (!drawing) return;
    ctx.lineTo(e.offsetX, e.offsetY);
    ctx.stroke();
})

canvas.addEventListener("mouseleave", e => {
    drawing = false;
})

canvas.addEventListener("mouseup", e => {
    drawing = false;
    ask_bob()
})

// Verkleinert in mehreren Schritten (je max. Faktor 2), damit die Kanten weich bleiben wie bei MNIST
function downscale(src, sx, sy, sw, sh, tw, th) {
    let cur = document.createElement("canvas");
    cur.width = Math.max(1, Math.round(sw));
    cur.height = Math.max(1, Math.round(sh));
    let c = cur.getContext("2d");
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "high";
    c.drawImage(src, sx, sy, sw, sh, 0, 0, cur.width, cur.height);
    while (cur.width > tw || cur.height > th) {
        const next = document.createElement("canvas");
        next.width = Math.max(tw, Math.ceil(cur.width / 2));
        next.height = Math.max(th, Math.ceil(cur.height / 2));
        const nc = next.getContext("2d");
        nc.imageSmoothingEnabled = true;
        nc.imageSmoothingQuality = "high";
        nc.drawImage(cur, 0, 0, next.width, next.height);
        cur = next;
    }
    return cur;
}

function get_28x28_array() {
    const data = ctx.getImageData(0, 0, WIDTH, HEIGHT).data;

    // Bounding Box der Zeichnung (Alpha > 0)
    let minX = WIDTH, minY = HEIGHT, maxX = -1, maxY = -1;
    for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] > 0) {
            const p = i / 4;
            const x = p % WIDTH;
            const y = Math.floor(p / WIDTH);
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
        }
    }
    if (maxX === -1) return new Array(784).fill(0);

    const boxW = maxX - minX + 1;
    const boxH = maxY - minY + 1;

    // Seitenverhaeltnis erhalten, laengste Seite = 20px (wie MNIST)
    const scale = 20 / Math.max(boxW, boxH);
    const tw = Math.max(1, Math.round(boxW * scale));
    const th = Math.max(1, Math.round(boxH * scale));
    const small = downscale(canvas, minX, minY, boxW, boxH, tw, th);

    // Intensitaet = Alpha (Strich weiss auf transparent)
    const sd = small.getContext("2d").getImageData(0, 0, small.width, small.height).data;
    const sw = small.width, sh = small.height;

    // Schwerpunkt
    let mass = 0, cx = 0, cy = 0;
    for (let y = 0; y < sh; y++) {
        for (let x = 0; x < sw; x++) {
            const v = sd[(y * sw + x) * 4 + 3];
            mass += v; cx += v * x; cy += v * y;
        }
    }
    cx /= mass; cy /= mass;

    // Schwerpunkt auf (13.5, 13.5) schieben (Mitte des 28x28 Rasters)
    const offX = Math.round(13.5 - cx);
    const offY = Math.round(13.5 - cy);

    const pixels = new Array(784).fill(0);
    for (let y = 0; y < sh; y++) {
        for (let x = 0; x < sw; x++) {
            const nx = x + offX, ny = y + offY;
            if (nx >= 0 && nx < 28 && ny >= 0 && ny < 28) {
                pixels[ny * 28 + nx] = sd[(y * sw + x) * 4 + 3];
            }
        }
    }
    return pixels;
}
function ask_bob() {
    let pixels = get_28x28_array();

    fetch("/bobwasistdas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: pixels })
    })
    .then(res => res.json())
    .then(data => {
        console.log("Prediction:", data.predicted);
        console.log("Confidences:", data.confidences);
        
        let confidenceOfPrediction = data.confidences[data.predicted]
        console.log(`Das Model ist sich zu ${confidenceOfPrediction}% sicher.`);

        let confidenceText = "Alle Konfidenzwerte:\n";
        data.confidences.forEach((confidence, index) => {
            confidenceText += `Ziffer ${index}: ${(confidence * 100).toFixed(2)}%\n`;
        });
        console.log(confidenceText);
        
        // Optional: Anzeige im Browser
        const predictionElement = document.getElementById("prediction-output");
        const confidenceElement = document.getElementById("confidence-output");
        
        const predictedDigit = data.predicted;
        const confidenceValue = (data.confidences[predictedDigit] * 100).toFixed(2);

        // 3. Den Inhalt der HTML-Elemente aktualisieren
        predictionElement.textContent = predictedDigit;
        confidenceElement.textContent = `${confidenceValue}%`;
    });
}


function clear_canvas() {
    ctx.clearRect(0, 0, WIDTH, HEIGHT)
}