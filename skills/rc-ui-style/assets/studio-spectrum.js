// The travelling crest has its own small, transparent buffer. Its clock is the
// actual CSS transform, so scrubbing, pausing and a moving lens use one phase.
(() => {
  'use strict';
  function mount(pane, onPhase) {
    const layer = document.createElement('canvas');
    layer.className = 'rc-caustics';
    layer.setAttribute('aria-hidden','true');
    const ctx = layer.getContext('2d');
    if (!ctx) return;
    layer.hidden = true;
    pane.append(layer);
    const channel = window.RCPhotoGlass.channel;
    let frame = 0, source, gain = 0, buffer, drift, active = false;

    function stop(hold = false) {
      active = false;
      cancelAnimationFrame(frame);
      frame = 0;
      if (!hold) layer.hidden = true;
    }
    function release() {
      stop();
      source = drift = buffer = null;
      layer.width = layer.height = 1;
    }
    function schedule() {
      if (active && !frame && source) frame = requestAnimationFrame(render);
    }
    function render() {
      frame = 0;
      if (!active || !source || document.hidden || pane.dataset.material !== 'glass' ||
          pane.dataset.raw === 'true' || document.documentElement.dataset.studioActive === 'false') return stop();
      const band = pane.querySelector('.rc-sweep-band');
      const waves = pane.querySelectorAll('.rc-ripple-wave');
      const moving = pane.hasAttribute('data-sweep-active');
      const {width, height, photo, centerX, centerY, scaleX, scaleY, zoom} = source;
      const bandWidth = band?.offsetWidth;
      const sweep = bandWidth ? new DOMMatrixReadOnly(getComputedStyle(band).transform).m41 + width/2 : -width;
      if (moving && bandWidth && onPhase) onPhase(((sweep-width/2)/bandWidth+.77)/1.54);
      const light = sweep > -height*.16-50 && sweep < width+height*.16+50;
      if (moving || waves.length) schedule();
      if (!gain || (!light && !waves.length)) {
        layer.hidden = true;
        return;
      }
      const rings = Array.from(waves, wave => {
        const style = getComputedStyle(wave);
        return {
          cx: parseFloat(style.left), cy: parseFloat(style.top),
          radius: parseFloat(style.width)*.46*new DOMMatrixReadOnly(style.transform).a,
          opacity: Number(style.opacity)
        };
      });
      const w = buffer.width, h = buffer.height;
      const stepX = width/w, stepY = height/h;
      const data = buffer.data;
      data.fill(0);
      const span = Math.min(36, width*.11);
      for (let y=0; y<h; y++) {
        const py = (y+.5)*stepY;
        const by = py - height/2;
        const axis = sweep - .306*by;
        const first = rings.length ? 0 : Math.max(0, Math.floor((axis-span-6)/stepX));
        const end = rings.length ? w : Math.min(w, Math.ceil((axis+span+6)/stepX));
        for (let x=first; x<end; x++) {
          const px = (x+.5)*stepX;
          const i = y*w+x;
          const d = drift[i];
          const line = (px-axis+d)/span;
          const strength = Math.max(0,1-Math.abs(line));
          let dx = strength, dy = .306*strength;
          for (let r=0; r<rings.length; r++) {
            const {cx, cy, radius, opacity} = rings[r];
            const rx = px-cx, ry = py-cy;
            const length = Math.sqrt(rx*rx+ry*ry) || 1;
            const ring = Math.max(0,1-Math.abs(length-radius+d)/15) -
                       .52*Math.max(0,1-Math.abs(length-.6*radius-d)/10);
            const slope = ring*opacity*1.6/length;
            dx += rx*slope;
            dy += ry*slope;
          }
          const coverage = Math.min(1, Math.abs(dx)+Math.abs(dy));
          if (coverage < .01) continue;
          const u = (centerX+(px-width/2)/zoom)*scaleX-.5;
          const v = (centerY+by/zoom)*scaleY-.5;
          const ax = dx*gain*scaleX, ay = dy*gain*scaleY;
          // Displaced photo channels on both sides of the wave normal.
          const bend = 3+d;
          data[4*i] = channel(photo,u+ax*(bend+9),v+ay*(bend+9),0);
          data[4*i+1] = channel(photo,u+ax*bend,v+ay*bend,1);
          data[4*i+2] = channel(photo,u+ax*(bend-9),v+ay*(bend-9),2);
          data[4*i+3] = 235*coverage;
        }
      }
      ctx.putImageData(buffer,0,0);
      layer.hidden = false;
    }
    function update(next, amount) {
      const changed = next !== source || gain !== amount;
      source = next;
      gain = amount;
      if (!source) return stop();
      if (!changed && active) return;
      const {width, height} = source;
      const scale = Math.min(1,Math.sqrt(54000/(width*height)));
      const w = Math.max(1,Math.floor(width*scale)), h = Math.max(1,Math.floor(height*scale));
      if (!buffer || buffer.width !== w || buffer.height !== h) {
        layer.width = w;
        layer.height = h;
        buffer = ctx.createImageData(w,h);
        drift = new Float32Array(w*h);
        for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
          drift[y*w+x] = 2.5*Math.sin(.12*y+.041*x) + 1.4*Math.sin(.076*x-.052*y);
        }
      }
      active = true;
      cancelAnimationFrame(frame);
      render();
    }
    new MutationObserver(schedule).observe(pane,{childList:true, attributes:true,
      attributeFilter:['data-sweep-active','data-sweep-position']});
    return { source:update, stop, release, refresh() { active = true; schedule(); } };
  }
  window.RCSpectrum = Object.freeze({ mount });
})();
