// Optical geometry adapted from David Cooper's liquid-glass (MIT).
// Rounded bevels bend the photograph along their surface normal.
(() => {
  'use strict';

  const sources = new WeakMap();
  const zoom = 1.075;
  const maxSlope = .94;
  const arcHeight = 1 - Math.sqrt(1 - maxSlope * maxSlope);
  const specularLobe = Float32Array.from({ length: 513 }, (_, i) => Math.pow(i / 512, 38));

  function readPhoto(image) {
    const url = image.currentSrc || image.src;
    const cached = sources.get(image);
    if (cached && cached.url === url) return cached;
    const scratch = document.createElement('canvas');
    const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
    scratch.width = Math.max(1, Math.round(image.naturalWidth * scale));
    scratch.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = scratch.getContext('2d', { alpha: false, willReadFrequently: true });
    const photo = { url, width: scratch.width, height: scratch.height, pixels: null };
    if (ctx) {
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
      const normals = new Float32Array(w * h * 3);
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
          normals[3 * i] = nx * tilt;
          normals[3 * i + 1] = ny * tilt;
          normals[3 * i + 2] = nz;
          data.data[4 * i + 3] = 255;
        }
      }
      patches.push({ x0, y0, data, coords, normals, rgb: new Uint8ClampedArray(w * h * 3) });
    }
    patch(0, 0, cols, cap);
    patch(0, rows - cap, cols, cap);
    patch(0, cap, side, rows - 2 * cap);
    patch(cols - side, cap, side, rows - 2 * cap);
    return patches;
  }

  function sampleRim(patch, photo, centerX, centerY, photoWidth, photoHeight) {
    const { coords, rgb } = patch;
    const sx = photo.width / photoWidth, sy = photo.height / photoHeight;
    for (let i = 0; i < coords.length / 2; i++) {
      const u = Math.max(0, Math.min(photo.width - 1, (centerX + coords[2 * i]) * sx - .5));
      const v = Math.max(0, Math.min(photo.height - 1, (centerY + coords[2 * i + 1]) * sy - .5));
      const x = Math.floor(u), y = Math.floor(v);
      const a = (y * photo.width + x) * 4;
      const b = x + 1 < photo.width ? a + 4 : a;
      const stride = y + 1 < photo.height ? photo.width * 4 : 0;
      const fx = u - x, fy = v - y;
      for (let c = 0; c < 3; c++) {
        const upper = photo.pixels[a + c] * (1 - fx) + photo.pixels[b + c] * fx;
        const lower = photo.pixels[a + stride + c] * (1 - fx) + photo.pixels[b + stride + c] * fx;
        rgb[3 * i + c] = upper + (lower - upper) * fy;
      }
    }
  }

  function lightRim(ctx, patch, hx, hy, hz) {
    const { normals, rgb, data } = patch;
    for (let i = 0; i < rgb.length / 3; i++) {
      const nx = normals[3 * i], ny = normals[3 * i + 1], nz = normals[3 * i + 2];
      const grazing = 1 - nz;
      const half = Math.max(0, nx * hx + ny * hy + nz * hz);
      const specular = specularLobe[Math.min(512, Math.round(half * 512))];
      const reflect = Math.min(.8, .60 * specular * Math.min(1, grazing * 9) +
        .9 * grazing * grazing);
      const transmittance = (1 - reflect) * (1 - grazing * .12);
      for (let c = 0; c < 3; c++) data.data[4 * i + c] = rgb[3 * i + c] * transmittance + 255 * reflect;
    }
    ctx.putImageData(data, patch.x0, patch.y0);
  }

  function create(canvas) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return null;
    let shape = '', crop = '', previousImage, previousLight = '';
    let patches = [];
    function draw(image, { fieldWidth, fieldHeight, left, top, width, height, radius, lightX = -.72, lightY = -.82 }) {
      if (!image.naturalWidth || !image.naturalHeight || width < 2 || height < 2 || !fieldWidth || !fieldHeight) return false;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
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
      const photo = readPhoto(image);
      const nextCrop = [fieldWidth, fieldHeight, left, top].join('/');
      const moved = photo !== previousImage || crop !== nextCrop;
      const nextLight = [lightX, lightY].join('/');
      if (!moved && nextLight === previousLight) return true;
      if (moved) {
        const scale = Math.max(fieldWidth / image.naturalWidth, fieldHeight / image.naturalHeight);
        const photoWidth = image.naturalWidth * scale, photoHeight = image.naturalHeight * scale;
        const centerX = (photoWidth - fieldWidth) / 2 + left + width / 2;
        const centerY = (photoHeight - fieldHeight) / 2 + top + height / 2;
        // One accelerated image draw covers the clear center at native canvas resolution.
        ctx.setTransform(cols / width, 0, 0, rows / height, 0, 0);
        ctx.drawImage(image, width / 2 - centerX * zoom, height / 2 - centerY * zoom, photoWidth * zoom, photoHeight * zoom);
        if (photo.pixels) {
          for (const patch of patches) sampleRim(patch, photo, centerX, centerY, photoWidth, photoHeight);
        }
        crop = nextCrop;
        previousImage = photo;
      }
      // Half vector between a directional light above the pane and a frontal viewer.
      const length = Math.hypot(lightX, lightY, .6);
      const hx = lightX / length, hy = lightY / length, hz = .6 / length + 1;
      const halfLength = Math.hypot(hx, hy, hz);
      if (photo.pixels) {
        for (const patch of patches) lightRim(ctx, patch, hx / halfLength, hy / halfLength, hz / halfLength);
      }
      previousLight = nextLight;
      return true;
    }
    return { draw };
  }
  window.RCPhotoGlass = Object.freeze({ create });
})();
