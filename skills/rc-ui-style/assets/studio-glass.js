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
      const coords = new Float32Array(w * h * 4);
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
          // Cache a continuous surface variation and its spectral offset. No
          // frame-dependent noise: an immobile lens always gives identical pixels.
          const drift = tilt * (Math.sin(.091*px + .051*py) + .55*Math.sin(.13*py - .067*px));
          const spread = tilt * tilt * bevel * (.47 + .125*drift);
          coords[4 * i] = (px - nx*bend) / zoom;
          coords[4 * i + 1] = (py - ny*bend) / zoom;
          coords[4 * i + 2] = nx*spread - ny*drift;
          coords[4 * i + 3] = ny*spread + nx*drift;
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

  function channel(photo, x, y, c) {
    const u = Math.max(0, Math.min(photo.width - 1, x));
    const v = Math.max(0, Math.min(photo.height - 1, y));
    const ix = u | 0, iy = v | 0;
    const a = (iy * photo.width + ix) * 4 + c;
    const b = ix + 1 < photo.width ? a + 4 : a;
    const stride = iy + 1 < photo.height ? photo.width * 4 : 0;
    const fx = u - ix, fy = v - iy;
    const upper = photo.pixels[a] * (1 - fx) + photo.pixels[b] * fx;
    const lower = photo.pixels[a + stride] * (1 - fx) + photo.pixels[b + stride] * fx;
    return upper + (lower - upper) * fy;
  }

  function sampleRim(ctx, patch, photo, centerX, centerY, photoWidth, photoHeight, dispersion) {
    const { coords, light, data } = patch;
    const sx = photo.width / photoWidth, sy = photo.height / photoHeight;
    for (let i = 0; i < coords.length; i+=4) {
      const u = (centerX + coords[i]) * sx - .5;
      const v = (centerY + coords[i+1]) * sy - .5;
      const dx = coords[i+2] * dispersion * sx, dy = coords[i+3] * dispersion * sy;
      const t = light[i/2], r = light[i/2+1];
      data.data[i] = channel(photo,u+dx,v+dy,0)*t + r;
      data.data[i+1] = channel(photo,u,v,1)*t + r;
      data.data[i+2] = channel(photo,u-dx,v-dy,2)*t + r;
    }
    ctx.putImageData(data, patch.x0, patch.y0);
  }

  function create(canvas) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return null;
    let shape = '', crop = '', previousImage, sample;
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
    function draw(image, { fieldWidth, fieldHeight, left, top, width, height, radius, lightX, lightY, frost = 2, dispersion = .64 }) {
      if (!image.naturalWidth || !image.naturalHeight || width < 2 || height < 2 || !fieldWidth || !fieldHeight) return false;
      if (lightX != null || lightY != null) illuminate(lightX, lightY);
      const grain = Math.max(0, Math.min(4, Math.round(frost) || 0));
      // Do not rasterize a diffuse layer at text resolution. Keep controls native.
      // Keep narrow navigation strips at full CSS resolution. A tall frosted
      // lens can downsample its diffuse layer while the outline stays vector.
      const density = Math.max([1.5, 1, .8, .75, .72][grain], Math.min(1, 96/height));
      const dpr = Math.min(window.devicePixelRatio || 1, density, Math.sqrt(360000 / (width * height)));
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
      const nextCrop = [fieldWidth, fieldHeight, left, top, dispersion].join('/');
      if (photo === previousImage && crop === nextCrop) return true;
      const scale = Math.max(fieldWidth / image.naturalWidth, fieldHeight / image.naturalHeight);
      const photoWidth = image.naturalWidth * scale, photoHeight = image.naturalHeight * scale;
      const centerX = (photoWidth - fieldWidth) / 2 + left + width / 2;
      const centerY = (photoHeight - fieldHeight) / 2 + top + height / 2;
      // The center is a single native blit. Only perimeter strips need JS sampling.
      ctx.setTransform(cols / width, 0, 0, rows / height, 0, 0);
      ctx.drawImage(photo.pixels ? photo.scratch : image, width / 2 - centerX * zoom, height / 2 - centerY * zoom, photoWidth * zoom, photoHeight * zoom);
      sample = photo.pixels && { photo, width, height, centerX, centerY,
        scaleX: photo.width / photoWidth, scaleY: photo.height / photoHeight, zoom };
      if (photo.pixels) {
        for (const patch of patches) sampleRim(ctx, patch, photo, centerX, centerY, photoWidth, photoHeight, dispersion);
      }
      crop = nextCrop;
      previousImage = photo;
      return true;
    }
    function release() {
      shape = crop = '';
      patches = [];
      previousImage = sample = null;
      canvas.width = canvas.height = 1;
      illuminate();
    }
    return { draw, illuminate, release, sample: () => sample };
  }
  // Carry an unfinished crossfade onto the outgoing crop. On rapid reversals
  // the old photo and its lens keep the same opacity at every depth.
  function snapshot(canvas) {
    const layer = canvas.cloneNode();
    layer.removeAttribute('id');
    const ctx = layer.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(canvas,0,0);
    canvas.before(layer);
    for (const animation of canvas.getAnimations()) {
      if (animation instanceof Animation && animation.effect instanceof KeyframeEffect) {
        animation.effect.target = layer;
      }
    }
    return layer;
  }
  window.RCPhotoGlass = Object.freeze({ create, channel, snapshot });
})();
