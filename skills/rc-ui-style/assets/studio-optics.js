(() => {
  'use strict';
  const canvas = document.getElementById('optic');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const stage = canvas.closest('.optic-feature');
  const root = document.documentElement;
  const tau = Math.PI * 2;
  const count = 128, around = 32;
  const sections = [];
  // Each filament follows a closed cross-section of a softly twisted torus.
  for (let i = 0; i < count; i++) {
    const u = i * tau / count;
    const cu = Math.cos(u), su = Math.sin(u);
    const tube = .29 + .065 * Math.sin(3 * u + .5);
    const radius = .8 + .07 * Math.cos(3 * u - .2);
    const ring = [];
    for (let j = 0; j < around; j++) {
      const v = j * tau / around;
      const radial = radius + tube * Math.cos(v);
      ring.push([radial * cu,radial * su,.21 * Math.sin(u * 2 + .28) + tube * Math.sin(v)]);
    }
    sections.push({u,ring});
  }
  let width=0,height=0,visible=true,raf=0,last=0,phase=0,turn=0,targetTurn=0;
  let aimX=0,aimY=0,tiltX=0,tiltY=0,scrollVisible=true;
  function running() {
    return visible && scrollVisible && !document.hidden && root.dataset.studioMotion === 'on';
  }
  function paint() {
    if (!width || !height) return;
    ctx.clearRect(0,0,width,height);
    const size = Math.min(width * .365,height * .324);
    const cx = width * .51, cy = height * .46;
    const spinY = .38 + Math.sin(phase * .44) * .22 + tiltX * .22 + turn;
    const pitch = .86 + Math.cos(phase * .29) * .1 + tiltY * .18;
    const sy = Math.sin(spinY), co = Math.cos(spinY);
    const sp = Math.sin(pitch), cp = Math.cos(pitch);
    const roll = -.49 + Math.sin(phase * .24) * .12;
    const cr = Math.cos(roll), sr = Math.sin(roll);
    function project([x,y,z]) {
      const px = x * co + z * sy, zz = -x * sy + z * co;
      const py = y * cp - zz * sp, depth = y * sp + zz * cp;
      const scale = size * 3.8 / (3.8 - depth * .38);
      return [cx + (px * cr - py * sr) * scale, cy + (px * sr + py * cr) * scale, depth];
    }
    const rings = sections.map(({u,ring}) => {
      const points = ring.map(project);
      return {u,points,z:(points[0][2]+points[around/2][2])*.5};
    }).sort((a,b) => a.z-b.z);
    ctx.lineJoin = 'round';
    for (const {u,points,z} of rings) {
      const bright = .5 + .5 * Math.cos(u * 2.15 + .36 - spinY);
      const glint = Math.pow(bright,5);
      const edge = Math.min(1,Math.max(0,(z+1.2)/2.4));
      const line = 41 + edge * 19 + glint * 32;
      ctx.beginPath();
      points.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
      ctx.closePath();
      const metal = ctx.createLinearGradient(cx-size,cy-size,cx+size*.8,cy+size*.7);
      metal.addColorStop(0,'hsl(35 35% '+(15+bright*26)+'%)');
      metal.addColorStop(.43,'hsl(28 48% '+(18+edge*21)+'%)');
      metal.addColorStop(.67,'hsl(39 77% '+(26+glint*31)+'%)');
      metal.addColorStop(1,'hsl(18 36% '+(14+bright*18)+'%)');
      ctx.fillStyle = metal;
      ctx.fill();
      ctx.lineWidth = Math.max(.65,size*.0063);
      ctx.strokeStyle = 'hsla('+(27+glint*15)+' 76% '+line+'% / '+(.5+edge*.42)+')';
      ctx.stroke();
    }
  }
  function frame(stamp) {
    raf=0;
    if (!running()) return;
    if (!last || stamp-last >= 32) {
      const delta = last ? Math.min(65,stamp-last) : 16;
      phase += delta * .00068;
      const step=1-Math.exp(-delta/160);
      tiltX+=(aimX-tiltX)*step;tiltY+=(aimY-tiltY)*step;
      turn+=(targetTurn-turn)*(1-Math.exp(-delta/400));
      paint();
      last=stamp;
    }
    raf=requestAnimationFrame(frame);
  }
  function schedule() {
    cancelAnimationFrame(raf);
    last=0;
    if (visible && scrollVisible && !document.hidden) paint();
    if (running()) raf=requestAnimationFrame(frame);
  }
  function resize() {
    const bounds=canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    width=bounds.width;height=bounds.height;
    const dpr=Math.min(window.devicePixelRatio||1,1.75);
    canvas.width=Math.round(width*dpr);
    canvas.height=Math.round(height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    schedule();
  }
  document.getElementById('spin').addEventListener('click',() => {
    targetTurn+=Math.PI*.72;
    if (!running()) { turn=targetTurn;paint(); }
  });
  stage.addEventListener('pointermove',e => {
    if (e.pointerType==='touch' || !running()) return;
    const b=stage.getBoundingClientRect();
    aimX=(e.clientX-b.left)/b.width*2-1;
    aimY=(e.clientY-b.top)/b.height*2-1;
  });
  stage.addEventListener('pointerleave',() => {aimX=0;aimY=0;});
  const observer = new IntersectionObserver(entries => {
    scrollVisible=entries[0].isIntersecting;schedule();
  });
  observer.observe(canvas);
  new ResizeObserver(resize).observe(stage);
  window.addEventListener('studio:scene',e => {visible=e.detail.id==='overview';schedule();});
  window.addEventListener('studio:motion',schedule);
  document.addEventListener('visibilitychange',schedule);
  visible = !document.getElementById('panel-overview').hidden;
  resize();
})();
