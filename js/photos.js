/*
  Photos. Pick images from the device's photo library (on a phone this opens the Photos app),
  shrink them in the browser, and hand them to the server. Nothing is uploaded until a place
  is chosen and the rating is confirmed.
*/
const Photos = {
  MAX_EDGE: 1280,
  MAX_PER_BATCH: 12,

  // File -> resized JPEG data URL (keeps uploads small and the database light).
  async shrink(file) {
    const bitmap = await createImageBitmap(file).catch(() => null);
    let w, h, draw;
    if (bitmap) { w = bitmap.width; h = bitmap.height; draw = (ctx, cw, ch) => ctx.drawImage(bitmap, 0, 0, cw, ch); }
    else {
      const url = URL.createObjectURL(file);
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      URL.revokeObjectURL(url);
      w = img.naturalWidth; h = img.naturalHeight; draw = (ctx, cw, ch) => ctx.drawImage(img, 0, 0, cw, ch);
    }
    const k = Math.min(1, this.MAX_EDGE / Math.max(w, h));
    const cw = Math.round(w * k), ch = Math.round(h * k);
    const canvas = document.createElement("canvas");
    canvas.width = cw; canvas.height = ch;
    draw(canvas.getContext("2d"), cw, ch);
    return canvas.toDataURL("image/jpeg", 0.82);
  },

  // FileList -> [{ key, dataUrl }]; skips anything that isn't an image or can't be read.
  async fromFiles(fileList) {
    const out = [];
    for (const file of [...fileList].slice(0, this.MAX_PER_BATCH)) {
      if (!file.type.startsWith("image/")) continue;
      try { out.push({ key: Math.random().toString(36).slice(2), dataUrl: await this.shrink(file) }); }
      catch { /* unreadable image: skip it */ }
    }
    return out;
  },

  // Thumbnails. `kind` "pending" = chosen but not saved yet, "saved" = already on the server.
  gridHTML(items, kind, { addTile = false } = {}) {
    const cells = items.map((p) => `
      <div class="photo-tile">
        <img src="${kind === "pending" ? p.dataUrl : p.url}" alt="Your photo" loading="lazy" />
        <button class="photo-x" data-${kind}="${kind === "pending" ? p.key : p.id}" aria-label="Remove this photo">✕</button>
      </div>`).join("");
    const add = addTile ? `
      <label class="photo-tile add" aria-label="Add photos">
        <input type="file" accept="image/*" multiple class="photo-input" />
        <span class="photo-plus">＋</span><span>Add photos</span>
      </label>` : "";
    return cells + add;
  },
};
