// Optical geometry adapted from David Cooper's liquid-glass (MIT).
// Rounded bevels bend the photograph along their surface normal.
(() => {
  'use strict';

  const sources = new WeakMap();
  const zoom = 1.075;
  const maxSlope = .94;
  const arcHeight = 1 - Math.sqrt(1 - maxSlope * maxSlope);
  const specularLobe = Float32Array.from({ length: 513 }, (_, i) => Math.pow(i / 512, 38));

  function readPhoto(image, frost) {
    const url = image.currentSrc || image.src;
    const cached = sources.get(image);
    if (cached && cached.url === url && cached.frost === frost) return cached;
    const scratch = document.createElement('canvas');
    // Build one low-pass image per source and frost setting. Both the bevel and
    // the center use the same texels, so the two passes meet without a seam.
    const limit = [1600, 800, 480, 300, 180][frost];
    const scale = Math.min(1, limit / Math.max(image.naturalWidth, image.naturalHeight));
    scratch.width = Math.max(1, Math.round(image.naturalWidth * scale));
    scratch.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = scratch.getContext('2d', { alpha: false, willReadFrequently: true });
    const photo = { url, frost, scratch, width: scratch.width, height: scratch.height, pixels: null };
    if (ctx) {
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, 0, 0, scratch.width, scratch.height);
      try {
        photo.pixels = ctx.getImageData(0, 0, scratch.width, scratch.height).data;
      } catch (error) {
        if (error.name !== 'SecurityError') throw error;
        // An external image still supports the native magnified crop below.
      }
    }
    sources.set(image, photo);
    return photo;
  }

  function makeRim(ctx, width, height, radius, cols, rows) {
    const scaleX = cols / width, scaleY = rows / height;
    const bevel = Math.min(20, Math.min(width, height) * .12);
    const depth = 1.12 * bevel;
    // These strips cover even the diagonal portion of the rounded bevel.
    const padding = Math.max(bevel, radius * (1 - Math.SQRT1_2) + bevel * Math.SQRT1_2) + 2;
    const side = Math.min(Math.floor(cols / 2), Math.ceil(padding * scaleX));
    const cap = Math.min(Math.floor(rows / 2), Math.ceil(padding * scaleY));
    const patches = [];
    function patch(x0, y0, w, h) {
      if (w < 1 || h < 1) return;
      const data = ctx.createImageData(w, h);
      const coords = new Float32Array(w * h * 2);
      const light = new Float32Array(w * h * 2);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          const px = (x0 + x + .5) / scaleX - width / 2;
          const py = (y0 + y + .5) / scaleY - height / 2;
          const qx = Math.abs(px) - width / 2 + radius;
          const qy = Math.abs(py) - height / 2 + radius;
          const vx = Math.max(qx, 0), vy = Math.max(qy, 0);
          const corner = Math.hypot(vx, vy);
          const distance = corner + Math.min(Math.max(qx, qy), 0) - radius;
          const nx = Math.sign(px) * (corner ? vx / corner : Number(qx >= qy));
          const ny = Math.sign(py) * (corner ? vy / corner : Number(qy > qx));
          const tilt = maxSlope * Math.min(1, Math.max(0, 1 + distance / bevel));
          const nz = Math.sqrt(1 - tilt * tilt);
          const bend = depth * (1 - nz) / arcHeight;
          coords[2 * i] = (px - nx * bend) / zoom;
          coords[2 * i + 1] = (py - ny * bend) / zoom;
          // Bake the fixed key light into two coefficients once per shape.
          const grazing = 1 - nz;
          const half = Math.max(0, tilt * (-.336 * nx - .383 * ny) + .861 * nz);
          const specular = specularLobe[Math.min(512, Math.round(half * 512))];
          const reflect = Math.min(.8, .6 * specular * Math.min(1, grazing * 9) + .9 * grazing * grazing);
          light[2 * i] = (1 - reflect) * (1 - grazing * .12);
          light[2 * i + 1] = 255 * reflect;
          data.data[4 * i + 3] = 255;
        }
      }
      patches.push({ x0, y0, data, coords, light });
    }
    patch(0, 0, cols, cap);
    patch(0, rows - cap, cols, cap);
    patch(0, cap, side, rows - 2 * cap);
    patch(cols - side, cap, side, rows - 2 * cap);
    return patches;
  }

  function sampleRim(ctx, patch, photo, centerX, centerY, photoWidth, photoHeight) {
    const { coords, light, data } = patch;
    const sx = photo.width / photoWidth, sy = photo.height / photoHeight;
    for (let i = 0; i < coords.length / 2; i++) {
      const u = Math.max(0, Math.min(photo.width - 1, (centerX + coords[2 * i]) * sx - .5));
      const v = Math.max(0, Math.min(photo.height - 1, (centerY + coords[2 * i + 1]) * sy - .5));
      const x = Math.floor(u), y = Math.floor(v);
      const a = (y * photo.width + x) * 4;
      const b = x + 1 < photo.width ? a + 4 : a;
      const stride = y + 1 < photo.height ? photo.width * 4 : 0;
      const fx = u - x, fy = v - y;
      const transmission = light[2 * i], reflection = light[2 * i + 1];
      for (let c = 0; c < 3; c++) {
        const upper = photo.pixels[a + c] * (1 - fx) + photo.pixels[b + c] * fx;
        const lower = photo.pixels[a + stride + c] * (1 - fx) + photo.pixels[b + stride + c] * fx;
        data.data[4 * i + c] = (upper + (lower - upper) * fy) * transmission + reflection;
      }
    }
    ctx.putImageData(data, patch.x0, patch.y0);
  }

  function create(canvas) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return null;
    let shape = '', crop = '', previousImage;
    // Specular motion lives on the clipped rim; the optical texture stays put.
    const rim = document.createElement('span');
    rim.className = 'rc-glass-rim';
    rim.setAttribute('aria-hidden','true');
    const glint = document.createElement('span');
    rim.append(glint);
    canvas.after(rim);
    function illuminate(x, y) {
      if (x == null || y == null) {
        glint.style.opacity = '0';
        return;
      }
      glint.style.opacity = '1';
      glint.style.transform = 'translate(' + (x * 50) + '%, ' + (y * 50) + '%)';
    }
    let patches = [];
    function draw(image, { fieldWidth, fieldHeight, left, top, width, height, radius, lightX, lightY, frost = 2 }) {
      if (!image.naturalWidth || !image.naturalHeight || width < 2 || height < 2 || !fieldWidth || !fieldHeight) return false;
      if (lightX != null || lightY != null) illuminate(lightX, lightY);
      const grain = Math.max(0, Math.min(4, Math.round(frost) || 0));
      // Do not rasterize a diffuse layer at text resolution. Keep controls native.
      const dpr = Math.min(window.devicePixelRatio || 1, grain ? 1 : 1.5, Math.sqrt(360000 / (width * height)));
      const cols = Math.round(width * dpr), rows = Math.round(height * dpr);
      const r = Math.max(0, Math.min(radius, width / 2, height / 2));
      const key = [cols, rows, width, height, r].join('/');
      if (shape !== key) {
        canvas.width = cols;
        canvas.height = rows;
        patches = makeRim(ctx, width, height, r, cols, rows);
        shape = key;
        crop = '';
      }
      const photo = readPhoto(image, grain);
      const nextCrop = [fieldWidth, fieldHeight, left, top].join('/');
      if (photo === previousImage && crop === nextCrop) return true;
      const scale = Math.max(fieldWidth / image.naturalWidth, fieldHeight / image.naturalHeight);
      const photoWidth = image.naturalWidth * scale, photoHeight = image.naturalHeight * scale;
      const centerX = (photoWidth - fieldWidth) / 2 + left + width / 2;
      const centerY = (photoHeight - fieldHeight) / 2 + top + height / 2;
      // The center is a single native blit. Only perimeter strips need JS sampling.
      ctx.setTransform(cols / width, 0, 0, rows / height, 0, 0);
      ctx.drawImage(photo.pixels ? photo.scratch : image, width / 2 - centerX * zoom, height / 2 - centerY * zoom, photoWidth * zoom, photoHeight * zoom);
      if (photo.pixels) {
        for (const patch of patches) sampleRim(ctx, patch, photo, centerX, centerY, photoWidth, photoHeight);
      }
      crop = nextCrop;
      previousImage = photo;
      return true;
    }
    function release() {
      shape = crop = '';
      patches = [];
      previousImage = null;
      canvas.width = canvas.height = 1;
      illuminate();
    }
    return { draw, illuminate, release };
  }
  window.RCPhotoGlass = Object.freeze({ create });
})();
