// Nano Banana Sprite Sheet Loader, Magenta Chroma-Keyer, Defringer & Auto-Slicer
class SpriteManager {
  constructor() {
    this.bg = null;
    this.hero = {};
    this.enemies = {};
    this.tiles = {};
    this.flags = {};
    this.ready = false;
  }

  loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = (e) => reject(new Error(`Failed to load ${src}`));
      img.src = src;
    });
  }

  chromaKeyCanvas(img) {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);

    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    // Pass 1: Remove magenta background & interior gaps between limbs
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      // Strong magenta or JPEG-compressed magenta near sprites
      const rg = r - g;
      const bg = b - g;
      if (r > 130 && b > 130 && rg > 50 && bg > 50 && Math.abs(r - b) < 90) {
        d[i + 3] = 0;
      }
    }

    // Pass 2: 2-pass defringe for pixels adjacent to transparent background
    for (let pass = 0; pass < 2; pass++) {
      const toClear = [];
      const toDarken = [];
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = (y * w + x) * 4;
          if (d[idx + 3] === 0) continue;

          // Check 4-neighbors for transparency
          const hasTransparentNeighbor =
            (x > 0 && d[idx - 4 + 3] === 0) ||
            (x < w - 1 && d[idx + 4 + 3] === 0) ||
            (y > 0 && d[idx - w * 4 + 3] === 0) ||
            (y < h - 1 && d[idx + w * 4 + 3] === 0);

          if (!hasTransparentNeighbor) continue;

          const r = d[idx];
          const g = d[idx + 1];
          const b = d[idx + 2];
          if (r > g + 22 && b > g + 22 && Math.abs(r - b) < 95) {
            if (r + b > 240 && g < 120) {
              toClear.push(idx);
            } else {
              toDarken.push(idx);
            }
          }
        }
      }
      for (const idx of toClear) {
        d[idx + 3] = 0;
      }
      for (const idx of toDarken) {
        const g = d[idx + 1];
        d[idx] = Math.min(d[idx], g + 8);
        d[idx + 2] = Math.min(d[idx + 2], g + 8);
      }
    }

    ctx.putImageData(imgData, 0, 0);
    return canvas;
  }

  sliceGrid(cleanCanvas, cols, rows, names) {
    const cellW = Math.floor(cleanCanvas.width / cols);
    const cellH = Math.floor(cleanCanvas.height / rows);
    const ctx = cleanCanvas.getContext('2d', { willReadFrequently: true });
    const result = {};

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const name = names[row * cols + col];
        if (!name) continue;

        const sx = col * cellW;
        const sy = row * cellH;
        const data = ctx.getImageData(sx, sy, cellW, cellH).data;

        let minX = cellW;
        let minY = cellH;
        let maxX = -1;
        let maxY = -1;

        for (let y = 0; y < cellH; y++) {
          for (let x = 0; x < cellW; x++) {
            const a = data[(y * cellW + x) * 4 + 3];
            if (a > 10) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }

        if (maxX < minX || maxY < minY) continue;

        const cw = maxX - minX + 1;
        const ch = maxY - minY + 1;
        const sprite = document.createElement('canvas');
        sprite.width = cw;
        sprite.height = ch;
        const sctx = sprite.getContext('2d');
        sctx.imageSmoothingEnabled = false;
        sctx.drawImage(cleanCanvas, sx + minX, sy + minY, cw, ch, 0, 0, cw, ch);
        result[name] = sprite;
      }
    }
    return result;
  }

  sliceHorizontalStrip(cleanCanvas, names) {
    const w = cleanCanvas.width;
    const h = cleanCanvas.height;
    const ctx = cleanCanvas.getContext('2d', { willReadFrequently: true });
    const data = ctx.getImageData(0, 0, w, h).data;

    // Find contiguous horizontal spans of columns containing opaque pixels
    const spans = [];
    let inSpan = false;
    let startX = 0;

    for (let x = 0; x < w; x++) {
      let colHasPixel = false;
      for (let y = 0; y < h; y++) {
        if (data[(y * w + x) * 4 + 3] > 10) {
          colHasPixel = true;
          break;
        }
      }
      if (colHasPixel && !inSpan) {
        inSpan = true;
        startX = x;
      } else if (!colHasPixel && inSpan) {
        inSpan = false;
        if (x - startX >= 10) spans.push([startX, x - 1]);
      }
    }
    if (inSpan && w - startX >= 10) spans.push([startX, w - 1]);

    // Fall back to uniform grid if unexpected count
    if (spans.length !== names.length) {
      return this.sliceGrid(cleanCanvas, names.length, 1, names);
    }

    const result = {};
    for (let i = 0; i < names.length; i++) {
      const [minX, maxX] = spans[i];
      let minY = h;
      let maxY = -1;
      for (let y = 0; y < h; y++) {
        for (let x = minX; x <= maxX; x++) {
          if (data[(y * w + x) * 4 + 3] > 10) {
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxY < minY) continue;
      const cw = maxX - minX + 1;
      const ch = maxY - minY + 1;
      const sprite = document.createElement('canvas');
      sprite.width = cw;
      sprite.height = ch;
      const sctx = sprite.getContext('2d');
      sctx.imageSmoothingEnabled = false;
      sctx.drawImage(cleanCanvas, minX, minY, cw, ch, 0, 0, cw, ch);
      result[names[i]] = sprite;
    }
    return result;
  }

  async loadAll() {
    const [bgImg, heroImg, enemiesImg, tilesImg, flagImg] = await Promise.all([
      this.loadImage('assets/bg_hills.jpg'),
      this.loadImage('assets/hero_sheet.jpg'),
      this.loadImage('assets/enemies_sheet.jpg'),
      this.loadImage('assets/tiles_sheet.jpg'),
      this.loadImage('assets/algeria_flag.jpg')
    ]);

    this.bg = bgImg;

    const heroClean = this.chromaKeyCanvas(heroImg);
    this.hero = this.sliceHorizontalStrip(heroClean, [
      'idle', 'run1', 'run2', 'run3', 'jump', 'skid'
    ]);

    const enemiesClean = this.chromaKeyCanvas(enemiesImg);
    this.enemies = this.sliceGrid(enemiesClean, 4, 2, [
      'goomba1', 'goomba2', 'goombaSquish', 'koopa1',
      'koopa2', 'shell', 'mushroom', 'coin'
    ]);

    const tilesClean = this.chromaKeyCanvas(tilesImg);
    this.tiles = this.sliceGrid(tilesClean, 4, 2, [
      'grass', 'dirt', 'question', 'brick',
      'used', 'pipeTop', 'pipeBody', 'goalPost'
    ]);

    const flagClean = this.chromaKeyCanvas(flagImg);
    this.flags = this.sliceHorizontalStrip(flagClean, ['f1', 'f2']);

    this.ready = true;
  }
}

window.spriteManager = new SpriteManager();
