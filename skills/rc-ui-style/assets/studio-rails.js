for(const [name,label,mode,initial] of [
  ['水平位移','Unclamp · 可越界','free',0],
  ['不透明度','Clamp · 0–100%','bound',70],
  ['色调偏移','双向 · −100 至 +100','signed',15]
]){
  const row=document.createElement('div');
  row.className='rail-row '+mode;
  const free=mode==='free',signed=mode==='signed',min=signed?-100:0;
  row.innerHTML=`<span>${name}<small>${label}</small></span>
    <div class="rail" tabindex="0" role="slider" aria-label="${name}"><i></i></div>
    <input type="number" aria-label="${name}数值">
    <button type="button" title="复位" aria-label="复位${name}">↺</button>`;
  document.querySelector('#sliders').append(row);
  const rail=row.querySelector('.rail'), field=row.querySelector('input');
  let value=initial,center=0,drag=null;
  if(!free){field.min=min;field.max=100}
  function set(n){
    if(Number.isFinite(n))value=Math.round(free?n:Math.max(min,Math.min(100,n)));
    if(free)center=Math.min(value+50,Math.max(value-50,center));
    const pct=free?50+value-center:signed?50+value/2:value;
    field.value=value;
    rail.setAttribute('aria-valuemin',free?center-50:min);
    rail.setAttribute('aria-valuemax',free?center+50:100);
    rail.setAttribute('aria-valuenow',value);
    rail.setAttribute('aria-valuetext',(signed&&value>0?'+':'')+value);
    rail.style.setProperty('--pos',pct+'%');
    rail.style.setProperty('--left',Math.min(signed?50:0,pct)+'%');
    rail.style.setProperty('--span',Math.abs(pct-(signed?50:0))+'%');
  }
  function reset(){center=0;set(initial)}
  row.querySelector('button').onclick=reset;
  field.onchange=()=>set(field.valueAsNumber);
  rail.onkeydown=e=>{
    const delta={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1,PageDown:-10,PageUp:10}[e.key];
    if(delta)set(value+delta*(e.shiftKey?10:1));
    else if(e.key==='Home')free?reset():set(min);
    else if(e.key==='End'&&!free)set(100);
    else return;
    e.preventDefault();
  };
  rail.onpointerdown=e=>{
    if(e.button!==0||drag)return;
    rail.setPointerCapture(e.pointerId);
    rail.focus({preventScroll:true});
    const r=rail.getBoundingClientRect();
    drag={id:e.pointerId,x:r.left,width:r.width,base:free?center-50:min};
    rail.dataset.drag='';
    rail.onpointermove(e);
  };
  rail.onpointermove=e=>{
    if(drag?.id===e.pointerId)set(drag.base+(e.clientX-drag.x)*(100-min)/drag.width);
  };
  rail.onlostpointercapture=()=>{drag=null;delete rail.dataset.drag};
  rail.ondblclick=reset;
  set(initial);
}
