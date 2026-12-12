// A faceted copper loop. Reuse the mesh, projection buffers and light palette.
// All frames are demand-driven, including the short settling period after input.
(() => {
  'use strict';
  const canvas = document.getElementById('optic');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const stage = canvas.closest('.optic-feature');
  const root = document.documentElement;
  const tau = 2 * Math.PI;
  const sections = 52, sides = 11;
  const points = [], faces = [], visibleFaces = [];
  const metal = Array.from({length:256}, (_,i) => {
    const t = i / 255;
    return 'rgb(' + [43+237*Math.sqrt(t), 20+189*t+60*t**3, 14+96*t+140*t**3].map(Math.round).join(',') + ')';
  });

  for (let i=0; i<sections; i++) {
    const u = i * tau / sections;
    const radius = .8 + .085 * Math.cos(3*u);
    const tube = .285 + .066 * Math.sin(3*u+.74);
    for (let j=0; j<sides; j++) {
      const v = (j + (i%2)*.5) * tau / sides + u * 2;
      const r = radius + tube * Math.cos(v);
      points.push({ x:r*Math.cos(u), y:r*Math.sin(u), z:.29*Math.sin(2*u+.28) + tube*Math.sin(v) });
    }
  }
  function point(i,j) { return points[(i%sections)*sides + (j+sides)%sides]; }
  function face(a,b,c) { faces.push({a,b,c,depth:0,shade:0}); }
  for (let i=0; i<sections; i++) {
    for (let j=0; j<sides; j++) {
      const a=point(i,j), b=point(i+1,j), c=point(i+1,j+1), d=point(i,j+1);
      if (i%2) { face(a,b,c); face(a,c,d); }
      else { face(a,b,d); face(b,c,d); }
    }
  }

  let width=0, height=0, visible=false, frame=0, last=0;
  let yaw=-.6, target=.35, pitch=.72, lean=0, aimX=0, aimY=0;
  let active = !document.getElementById('panel-overview').hidden;
  const enabled = () => root.dataset.studioMotion === 'on';
  const byDepth = (a,b) => a.depth-b.depth;

  function paint() {
    ctx.clearRect(0,0,width,height);
    const size = Math.min(width*.338,height*.305);
    const cx = width*.52, cy = height*.424;
    const angle = yaw+lean, sy = Math.sin(angle), co = Math.cos(angle);
    const sp = Math.sin(pitch), cp = Math.cos(pitch);
    const cr = Math.cos(-.43), sr = Math.sin(-.43);
    for (const p of points) {
      const x = p.x*co - p.y*sy, y = p.x*sy + p.y*co;
      const v = y*cp - p.z*sp;
      p.depth = y*sp + p.z*cp;
      p.u = x*cr-v*sr;
      p.v = x*sr+v*cr;
      const k = size/(1-p.depth*.095);
      p.sx = cx+p.u*k;
      p.sy = cy+p.v*k;
    }
    visibleFaces.length = 0;
    for (const f of faces) {
      const {a,b,c}=f;
      const ux=b.u-a.u, uy=b.v-a.v, uz=b.depth-a.depth;
      const vx=c.u-a.u, vy=c.v-a.v, vz=c.depth-a.depth;
      const nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx;
      if (nz < 0) continue;
      const length = Math.sqrt(nx*nx + ny*ny + nz*nz);
      const diffuse = Math.max(0,(-nx*.52-ny*.77+nz*.36)/length);
      const key = Math.max(0,(-nx*.32-ny*.49+nz*.81)/length);
      const fill = Math.max(0,(nx*.84+ny*.08+nz*.54)/length);
      f.depth=(a.depth+b.depth+c.depth)/3;
      const brightness = .045+.39*diffuse + .76*key**15 + .72*fill**8 + .34*(1-nz/length)**3 + .07*f.depth;
      f.shade = Math.min(255,Math.max(0,Math.round(brightness*255)));
      visibleFaces.push(f);
    }
    visibleFaces.sort(byDepth);
    ctx.lineWidth = .85;
    ctx.lineJoin = 'round';
    for (const {a,b,c,shade} of visibleFaces) {
      ctx.beginPath();
      ctx.moveTo(a.sx,a.sy);
      ctx.lineTo(b.sx,b.sy);
      ctx.lineTo(c.sx,c.sy);
      ctx.closePath();
      ctx.fillStyle = ctx.strokeStyle = metal[shade];
      ctx.fill();
      ctx.stroke();
    }
  }

  function schedule() {
    if (!frame && active && visible && width && height && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = 0;
    if (!active || !visible || document.hidden) { last=0; return; }
    const dt = last ? Math.min(50, now-last) : 16;
    const smooth = enabled() ? Math.exp(-dt/108) : 0;
    const turn = enabled() ? Math.exp(-dt/370) : 0;
    yaw = target + (yaw-target)*turn;
    lean = aimX + (lean-aimX)*smooth;
    pitch = .72+aimY + (pitch-.72-aimY)*smooth;
    const moving = Math.abs(yaw-target)+Math.abs(lean-aimX)+Math.abs(pitch-.72-aimY) > .0006;
    last = moving ? now : 0;
    paint();
    if (moving) schedule();
  }
  function resize() {
    width=canvas.clientWidth;
    height=canvas.clientHeight;
    if (!width || !height) return;
    const dpr=Math.min(window.devicePixelRatio || 1,1.75,Math.sqrt(850000/(width*height)));
    canvas.width=Math.round(width*dpr);
    canvas.height=Math.round(height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    schedule();
  }
  document.getElementById('spin').addEventListener('click',() => {
    target=yaw+Math.PI*.72;
    schedule();
  });
  stage.addEventListener('pointermove',event => {
    if (event.pointerType==='touch' || !enabled()) return;
    const b=stage.getBoundingClientRect();
    aimX=((event.clientX-b.left)/b.width-.5)*.65;
    aimY=((event.clientY-b.top)/b.height-.5)*.5;
    schedule();
  });
  const reset = () => { aimX=aimY=0; schedule(); };
  stage.addEventListener('pointerleave',reset);
  new IntersectionObserver(([entry]) => { visible=entry.isIntersecting; schedule(); }).observe(canvas);
  new ResizeObserver(resize).observe(canvas);
  window.addEventListener('studio:scene',event => { active=event.detail.id==='overview'; reset(); });
  window.addEventListener('studio:motion',reset);
  document.addEventListener('visibilitychange',schedule);
})();
