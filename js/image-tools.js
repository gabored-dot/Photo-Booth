// Browser image pipeline: decode → web copy + 4R (4x6") print-ready copy @ 300 DPI.
// No stretching: the photo is scaled uniformly, then either fitted inside a white
// border ('fit') or center-cropped to fill the sheet ('fill').

export const PRINT_LONG = 1800;   // 6 in × 300 DPI
export const PRINT_SHORT = 1200;  // 4 in × 300 DPI
export const PRINT_DPI = 300;
// White safety border used in 'fit' mode (36 px = 3 mm). Borderless inkjets
// (e.g. Canon PIXMA) print slightly past the sheet edge; this keeps the whole
// photo on the paper and gives an even white frame.
export const FIT_MARGIN_PX = 36;
export const WEB_MAX_EDGE = 2560;
export const MIN_SHORT_EDGE = 500;  // smaller images would print blurry

/** Decodes an image file honouring EXIF orientation (phone photos). */
export async function decodeImage(file) {
  if (typeof createImageBitmap === "function") {
    try { return await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { /* fall back */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const sizeOf = (src) => ({ w: src.naturalWidth || src.width, h: src.naturalHeight || src.height });

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d", { alpha: false });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  return [c, ctx];
}

/** Returns the draw rectangle for a photo on a sheet — pure math, testable. */
export function computePlacement(srcW, srcH, sheetW, sheetH, mode, margin = FIT_MARGIN_PX) {
  if (mode === "fill") {
    const s = Math.max(sheetW / srcW, sheetH / srcH);
    const w = srcW * s, h = srcH * s;
    return { x: (sheetW - w) / 2, y: (sheetH - h) / 2, w, h, scale: s };
  }
  const boxW = sheetW - 2 * margin, boxH = sheetH - 2 * margin;
  const s = Math.min(boxW / srcW, boxH / srcH);
  const w = srcW * s, h = srcH * s;
  return { x: (sheetW - w) / 2, y: (sheetH - h) / 2, w, h, scale: s };
}

/** 1800×1200 (landscape photo) or 1200×1800 (portrait photo) print sheet. */
export function renderPrintCanvas(src, mode = "fit") {
  const { w, h } = sizeOf(src);
  const landscape = w >= h;
  const W = landscape ? PRINT_LONG : PRINT_SHORT;
  const H = landscape ? PRINT_SHORT : PRINT_LONG;
  const [c, ctx] = makeCanvas(W, H);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);
  const p = computePlacement(w, h, W, H, mode);
  ctx.drawImage(src, Math.round(p.x), Math.round(p.y), Math.round(p.w), Math.round(p.h));
  return c;
}

export function renderWebCanvas(src, maxEdge = WEB_MAX_EDGE) {
  const { w, h } = sizeOf(src);
  const s = Math.min(1, maxEdge / Math.max(w, h));
  const [c, ctx] = makeCanvas(Math.round(w * s), Math.round(h * s));
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

export function canvasToJpeg(canvas, quality) {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("JPEG encoding failed"))), "image/jpeg", quality));
}

/** Writes the DPI into the JPEG's JFIF header (canvas output says 72/1:1). */
export function setJpegDpiBytes(bytes, dpi = PRINT_DPI) {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error("Not a JPEG");
  const isJfif = bytes[2] === 0xff && bytes[3] === 0xe0 &&
    bytes[6] === 0x4a && bytes[7] === 0x46 && bytes[8] === 0x49 && bytes[9] === 0x46 && bytes[10] === 0x00;
  if (isJfif) {
    const out = bytes.slice();
    out[13] = 1;                                  // units: dots per inch
    out[14] = dpi >> 8; out[15] = dpi & 0xff;     // X density
    out[16] = dpi >> 8; out[17] = dpi & 0xff;     // Y density
    return out;
  }
  // No JFIF segment — insert one right after SOI.
  const app0 = new Uint8Array([0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x01,
    dpi >> 8, dpi & 0xff, dpi >> 8, dpi & 0xff, 0x00, 0x00]);
  const out = new Uint8Array(bytes.length + app0.length);
  out.set(bytes.subarray(0, 2), 0);
  out.set(app0, 2);
  out.set(bytes.subarray(2), 2 + app0.length);
  return out;
}

export async function setJpegDpi(blob, dpi = PRINT_DPI) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return new Blob([setJpegDpiBytes(bytes, dpi)], { type: "image/jpeg" });
}

/**
 * Full pipeline for one guest file.
 * @returns {{ web: Blob, print: Blob, thumbUrl: string, width: number, height: number }}
 */
export async function prepareImage(file, { fitMode = "fit", maxBytes = 30 * 1024 * 1024 } = {}) {
  if (!file.type.startsWith("image/") && !/\.(jpe?g|png|heic|heif|webp)$/i.test(file.name)) {
    throw new Error("Not an image file");
  }
  if (file.size > maxBytes) throw new Error(`Too large (max ${Math.round(maxBytes / 1048576)} MB)`);

  let src;
  try { src = await decodeImage(file); } catch {
    throw new Error("This photo format isn't supported. Try a JPEG or take the photo with your camera app.");
  }
  try {
    const { w, h } = sizeOf(src);
    if (Math.min(w, h) < MIN_SHORT_EDGE) throw new Error("Photo resolution is too low to print");

    const webCanvas = renderWebCanvas(src);
    const web = await canvasToJpeg(webCanvas, 0.85);
    const thumb = renderWebCanvas(webCanvas, 240);
    const thumbUrl = URL.createObjectURL(await canvasToJpeg(thumb, 0.7));

    const printCanvas = renderPrintCanvas(src, fitMode);
    const print = await setJpegDpi(await canvasToJpeg(printCanvas, 0.92));
    return { web, print, thumbUrl, width: printCanvas.width, height: printCanvas.height };
  } finally {
    if (typeof src.close === "function") src.close();
  }
}

// =====================================================================
// Photo-booth sheets: 1 photo or 4 photos (2x2) inside a custom PNG frame
// =====================================================================

/** Compressed copy of one guest photo (kept as a JPEG blob to save phone memory). */
export async function prepareSource(file, { maxBytes = 30 * 1024 * 1024 } = {}) {
  if (!file.type.startsWith("image/") && !/\.(jpe?g|png|heic|heif|webp)$/i.test(file.name)) throw new Error("Not an image file");
  if (file.size > maxBytes) throw new Error(`Too large (max ${Math.round(maxBytes / 1048576)} MB)`);
  let src;
  try { src = await decodeImage(file); } catch {
    throw new Error("This photo format isn't supported. Try a JPEG or take the photo with your camera app.");
  }
  try {
    const { w, h } = sizeOf(src);
    if (Math.min(w, h) < MIN_SHORT_EDGE) throw new Error("Photo resolution is too low to print");
    const web = await canvasToJpeg(renderWebCanvas(src), 0.85);
    return { web, width: w, height: h };
  } finally { if (typeof src.close === "function") src.close(); }
}

/** Loads a frame PNG from a URL (fetched as a blob so the canvas is never "tainted"). */
export async function loadFrame(url) {
  const res = await fetch(url, { cache: "force-cache" });
  if (!res.ok) throw new Error(`Frame couldn't load (${res.status})`);
  return createImageBitmap(await res.blob());
}

/** Built-in layouts used when no custom frame has been uploaded. Fractions of the sheet. */
export function defaultLayout(layout) {
  if (layout === "grid") {
    // portrait 1200x1800: 50px margins, 24px gutter, 200px caption band at the bottom
    const m = 50 / 1200, g = 24, cw = (1200 - 100 - g) / 2, ch = (1800 - 50 - 200 - g) / 2;
    const s = [];
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
      s.push({ x: (50 + c * (cw + g)) / 1200, y: (50 + r * (ch + g)) / 1800, w: cw / 1200, h: ch / 1800 });
    }
    return { portrait: true, slots: s, caption: true, margin: m };
  }
  return null; // single without a frame = classic white-border print (fit/fill setting)
}

function drawCover(ctx, src, x, y, w, h) {
  const { w: sw, h: sh } = sizeOf(src);
  const s = Math.max(w / sw, h / sh);
  const cw = w / s, ch = h / s;
  ctx.drawImage(src, (sw - cw) / 2, (sh - ch) / 2, cw, ch, x, y, w, h);
}

function drawPrintNumber(ctx, W, H, no) {
  const text = `#${no}`;
  ctx.font = "600 30px Inter, Arial, sans-serif";
  const tw = ctx.measureText(text).width;
  const pw = tw + 28, ph = 46, x = W - pw - 30, y = H - ph - 26;
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, pw, ph, 23) : ctx.rect(x, y, pw, ph); ctx.fill();
  ctx.fillStyle = "#2a1a26"; ctx.textBaseline = "middle"; ctx.textAlign = "center";
  ctx.fillText(text, x + pw / 2, y + ph / 2 + 1);
}

/**
 * Builds the final 4R print sheet.
 *  sources:  JPEG blobs (1 for 'single', 4 for 'grid'); missing ones show as empty windows
 *  frame:    { bitmap, slots } from the admin's PNG, or null for the built-in layout
 * Returns { print: Blob (JPEG, 300 DPI), url, width, height }
 */
export async function composeSheet(sources, { layout = "single", frame = null, fitMode = "fit", printNo = null,
                                              showNumber = true, caption = "", quality = 0.92 } = {}) {
  const bitmaps = [];
  try {
    for (const b of sources) bitmaps.push(b ? await createImageBitmap(b) : null);
    let canvas;

    if (frame) {
      const portrait = frame.bitmap.height >= frame.bitmap.width;
      const W = portrait ? PRINT_SHORT : PRINT_LONG, H = portrait ? PRINT_LONG : PRINT_SHORT;
      const [c, ctx] = makeCanvas(W, H); canvas = c;
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
      frame.slots.forEach((s, i) => {
        const x = s.x * W, y = s.y * H, w = s.w * W, h = s.h * H;
        if (bitmaps[i]) drawCover(ctx, bitmaps[i], x, y, w, h);
        else { ctx.fillStyle = "#e9e2e6"; ctx.fillRect(x, y, w, h); }
      });
      ctx.drawImage(frame.bitmap, 0, 0, W, H);
    } else if (layout === "grid") {
      const d = defaultLayout("grid");
      const [c, ctx] = makeCanvas(PRINT_SHORT, PRINT_LONG); canvas = c;
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, PRINT_SHORT, PRINT_LONG);
      d.slots.forEach((s, i) => {
        const x = s.x * PRINT_SHORT, y = s.y * PRINT_LONG, w = s.w * PRINT_SHORT, h = s.h * PRINT_LONG;
        if (bitmaps[i]) drawCover(ctx, bitmaps[i], x, y, w, h);
        else { ctx.fillStyle = "#e9e2e6"; ctx.fillRect(x, y, w, h); }
      });
      if (caption) {
        ctx.fillStyle = "#2a1a26"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = "italic 64px 'Instrument Serif', Georgia, serif";
        ctx.fillText(caption, PRINT_SHORT / 2, PRINT_LONG - 128, PRINT_SHORT - 240);
        ctx.font = "500 26px Inter, Arial, sans-serif"; ctx.fillStyle = "#76626f";
        ctx.fillText(new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }), PRINT_SHORT / 2, PRINT_LONG - 70);
      }
    } else {
      canvas = bitmaps[0] ? renderPrintCanvas(bitmaps[0], fitMode) : makeCanvas(PRINT_LONG, PRINT_SHORT)[0];
    }

    if (showNumber && printNo) drawPrintNumber(canvas.getContext("2d"), canvas.width, canvas.height, printNo);
    const print = await setJpegDpi(await canvasToJpeg(canvas, quality));
    return { print, url: URL.createObjectURL(print), width: canvas.width, height: canvas.height };
  } finally {
    for (const b of bitmaps) b?.close?.();
  }
}

/**
 * Finds the transparent photo windows in a frame PNG (admin side).
 * Returns { portrait, slots: [{x,y,w,h}] } in fractions, ordered left→right, top→bottom.
 */
export function detectSlots(bitmap) {
  const portrait = bitmap.height >= bitmap.width;
  const W = portrait ? 300 : 450, H = portrait ? 450 : 300; // 1/4 scale analysis grid
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d", { alpha: true, willReadFrequently: true });
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bitmap, 0, 0, W, H);
  const a = ctx.getImageData(0, 0, W, H).data;
  const clear = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) clear[i] = a[i * 4 + 3] < 128 ? 1 : 0;
  const seen = new Uint8Array(W * H), boxes = [];
  for (let start = 0; start < W * H; start++) {
    if (!clear[start] || seen[start]) continue;
    let minX = W, minY = H, maxX = 0, maxY = 0, n = 0;
    const stack = [start]; seen[start] = 1;
    while (stack.length) {
      const p = stack.pop(), x = p % W, y = (p / W) | 0; n++;
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      for (const q of [p - 1, p + 1, p - W, p + W]) {
        if (q < 0 || q >= W * H || seen[q] || !clear[q]) continue;
        if ((q === p - 1 && x === 0) || (q === p + 1 && x === W - 1)) continue;
        seen[q] = 1; stack.push(q);
      }
    }
    if (n > W * H * 0.015) boxes.push({ x: minX / W, y: minY / H, w: (maxX - minX + 1) / W, h: (maxY - minY + 1) / H });
  }
  boxes.sort((p, q) => (Math.abs(p.y - q.y) < 0.05 ? p.x - q.x : p.y - q.y));
  const r = (v) => Math.round(v * 10000) / 10000;
  return { portrait, slots: boxes.map((b) => ({ x: r(b.x), y: r(b.y), w: r(b.w), h: r(b.h) })) };
}

/** "Save to my phone": share sheet (→ Save Image to Photos) where supported, else a normal download. */
export async function saveToPhone(blob, fileName) {
  const file = new File([blob], fileName, { type: "image/jpeg" });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: fileName }); return "shared"; }
    catch (e) { if (e?.name === "AbortError") return "cancelled"; }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = fileName;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return "downloaded";
}
