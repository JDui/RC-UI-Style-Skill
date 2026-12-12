// Optical geometry adapted from David Cooper's liquid-glass (MIT).
// Rounded bevels bend the photograph along their surface normal.
(() => {
  'use strict';

  const mipDepth = [0, 1, 1, 2, 3];
  const zoom = 1.075;
  const maxSlope = .94;
  const arcHeight = 1 - Math.sqrt(1 - maxSlope * maxSlope);
  const specularLobe = Float32Array.from({ length: 513 }, (_, i) => Math.pow(i / 512, 38));

  // Filter two byte channels in parallel in separate 16-bit lanes. The peak
  // sum is 16 * 255, so neither the sum nor rounding carries into the next lane.
  const mask = 0x00ff00ff;
  // Separable binomial kernels: [1 2 1]/4 or [1 4 6 4 1]/16.
  function gaussian(a, b, c, d, e, light) {
    const middle = (b & mask) + (d & mask);
    if (light) return ((middle + 2*(c & mask) + 0x00020002) >>> 2) & mask;
    return (((a & mask) + 4*middle + 6*(c & mask) + (e & mask) + 0x00080008) >>> 4) & mask;
  }

  // Clamp the taps at both ends of each line, including single-pixel axes.
  function blurLines(src, dst, length, lines, step, stride, light) {
    for (let line = 0; line < lines; line++) {
      const start = line * stride, end = start + (length - 1) * step;
      for (let i = start; i <= end; i += step) {
        const a = src[Math.max(start, i - 2*step)], b = src[Math.max(start, i - step)];
        const d = src[Math.min(end, i + step)], e = src[Math.min(end, i + 2*step)];
        const c = src[i];
        const lo = gaussian(a, b, c, d, e, light);
        const hi = gaussian(a >>> 8, b >>> 8, c >>> 8, d >>> 8, e >>> 8, light);
        dst[i] = lo | (hi << 8);
      }
    }
  }

  function rasterize(source, width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
    if (!ctx) return null;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, width, height);
    return ctx;
  }

  function photoSource(image, url) {
    const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));
    const base = scale === 1 ? image : rasterize(image, width, height)?.canvas;
    return { image, url, levels: [{ bitmap: base, width, height }] };
  }

  // Build only the missing mip levels. Never blur the pyramid in place:
  // changing the order of frost settings must not change the resulting photo.
  function readPhoto(source, frost) {
    const { levels } = source;
    const depth = mipDepth[frost];
    while (levels.length <= depth) {
      const prev = levels[levels.length - 1];
      const width = Math.ceil(prev.width / 2), height = Math.ceil(prev.height / 2);
      const bitmap = prev.bitmap && rasterize(prev.bitmap, width, height)?.canvas;
      levels.push({ bitmap, width, height });
    }
    const { bitmap, width, height } = levels[depth];
    const ctx = bitmap && rasterize(bitmap, width, height);
    const photo = { frost, width, height, scratch: ctx?.canvas, pixels: null };
    if (ctx) {
      try {
        const frame = ctx.getImageData(0, 0, width, height);
        const pixels = frame.data;
        if (frost) {
          const rgba = new Uint32Array(pixels.buffer, pixels.byteOffset, width * height);
          const temp = new Uint32Array(rgba.length);
          blurLines(rgba, temp, width, height, 1, width, frost === 1);
          blurLines(temp, rgba, height, width, width, 1, frost === 1);
          // The native center, refracting rim and moving waves share texels.
          ctx.putImageData(frame, 0, 0);
        }
        photo.pixels = pixels;
      } catch (error) {
        if (error.name !== 'SecurityError') throw error;
        // An external image still supports the native magnified crop below.
      }
    }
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
          const lobe = Math.min(512, half * 512), k = Math.min(511, lobe | 0);
          const specular = specularLobe[k] + (specularLobe[k+1] - specularLobe[k]) * (lobe - k);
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
    const { pixels, width, height } = photo;
    const u = Math.max(0, Math.min(width - 1, x));
    const v = Math.max(0, Math.min(height - 1, y));
    const ix = u | 0, iy = v | 0;
    const a = (iy * width + ix) * 4 + c, b = iy + 1 < height ? a + width * 4 : a;
    const step = ix + 1 < width ? 4 : 0;
    const fx = u - ix, fy = v - iy;
    const top = pixels[a] + (pixels[a+step] - pixels[a]) * fx;
    const bottom = pixels[b] + (pixels[b+step] - pixels[b]) * fx;
    return top + (bottom - top) * fy;
  }

  function sampleRim(ctx, patch, photo, centerX, centerY, photoWidth, photoHeight, dispersion) {
    const { coords, light, data } = patch;
    const sx = photo.width / photoWidth, sy = photo.height / photoHeight;
    const dest = data.data;
    const ox = centerX * sx - .5, oy = centerY * sy - .5;
    const spreadX = dispersion * sx, spreadY = dispersion * sy;
    for (let i = 0; i < coords.length; i+=4) {
      const u = ox + coords[i] * sx, v = oy + coords[i+1] * sy;
      const dx = coords[i+2] * spreadX, dy = coords[i+3] * spreadY;
      const t = light[i/2], r = light[i/2+1];
      dest[i] = channel(photo,u+dx,v+dy,0)*t + r;
      dest[i+1] = channel(photo,u,v,1)*t + r;
      dest[i+2] = channel(photo,u-dx,v-dy,2)*t + r;
    }
    ctx.putImageData(data, patch.x0, patch.y0);
  }

  function create(canvas) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return null;
    let shape = '', crop = '', source, previousImage, sample;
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
      // Filter the photograph, not the bevel. The output grid and normal map
      // stay fixed when switching frost, including on high-DPI screens.
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25, Math.sqrt(360000 / (width * height)));
      const cols = Math.max(1, Math.round(width * dpr)), rows = Math.max(1, Math.round(height * dpr));
      const r = Math.max(0, Math.min(radius, width / 2, height / 2));
      const key = [cols, rows, width, height, r].join('/');
      if (shape !== key) {
        canvas.width = cols;
        canvas.height = rows;
        patches = makeRim(ctx, width, height, r, cols, rows);
        shape = key;
        crop = '';
      }
      const url = image.currentSrc || image.src;
      if (source?.image !== image || source.url !== url) {
        source = photoSource(image, url);
      }
      // Only keep the last two settings for back-and-forth comparisons.
      if (source.current?.frost !== grain) {
        const next = source.last?.frost === grain ? source.last : readPhoto(source, grain);
        source.last = source.current;
        source.current = next;
      }
      const photo = source.current;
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
      source = previousImage = sample = null;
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
