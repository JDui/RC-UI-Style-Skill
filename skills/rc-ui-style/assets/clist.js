'use strict';
const board=$('board'), tree=$('tree'), drawer=document.querySelector('dialog');
const columns = [['持有设备',g=>g[4]==='持有'],...[2024,2025,2026].map(y=>[String(y),g=>g[3]===y]),['心愿池',g=>!g[3]]];
let lines='',nodes='',height=0;
function line(d){ lines+='<path d="'+d+'"/>'; }
function label(x,y,value,cls='branch'){
  nodes+='<div class="'+cls+'" style="left:'+x+'px;top:'+y+'px">'+value+'</div>';
}
label(700,16,'CList','root');
line('M700 56V88M140 88H1260');
columns.forEach(([name,accept],i)=>{
  const x=140+i*280;
  line('M'+x+' 88V112');
  label(x,112,name);
  let y=166;
  const trunk=x-124;
  line('M'+x+' 144V153H'+trunk);
  let last=153;
  for(const type of ['机身','镜头']){
    label(x-68,y,type,'category');
    line('M'+trunk+' '+last+'V'+(y+13)+'h19');
    last=y+13; y+=46;
    gear.forEach((g,k)=>{
      if(g[2]!==type||!accept(g))return;
      line('M'+trunk+' '+last+'V'+(y+24)+'h14');
      last=y+24;
      nodes+='<button class="device '+(g[4]==='持有'?'held':'')+'" data-key="'+k+'" style="left:'+(x-110)+'px;top:'+y+'px"><strong>'+g[0]+'</strong><small>'+g[1]+' · '+g[2]+'</small><span>'+g[4]+'</span><b>¥'+number(g[5])+'</b></button>';
      y+=126;
    });
    y+=8;
  }
  height=Math.max(height,y-12);
});
tree.style.cssText='width:1400px;height:'+height+'px';
tree.innerHTML='<svg aria-hidden="true" width="1400" height="'+height+'" fill="none" stroke="var(--wire)" stroke-width="1.6">'+lines+'</svg>'+nodes;
let x=0,y=0,z=1,fitZoom=1,auto=true,drag=null,moved=false;
let travel;
function paint(smooth=false){
  const start=travel || smooth ? getComputedStyle(tree).transform : 'none';
  travel?.cancel();travel=null;
  tree.style.transform='translate('+x+'px,'+y+'px) scale('+z+')';
  if(smooth && start!=='none' && !matchMedia('(prefers-reduced-motion:reduce)').matches &&
      document.documentElement.dataset.studioMotion!=='off'){
    travel=tree.animate([{transform:start},{transform:tree.style.transform}],
      {duration:180,easing:'cubic-bezier(.2,.78,.2,1)'});
    travel.onfinish=()=>{travel=null};
  }
  $('scale').value=Math.round(z*100)+'%';
}
function fit(readable=false){
  if(!board.clientWidth||!board.clientHeight)return;
  auto=true;
  z=fitZoom=Math.max(.04,Math.min(1.3,(board.clientWidth-32)/1400,(board.clientHeight-32)/height));
  if(readable===true && z<.65){
    z=Math.min(1,Math.max(.74,(board.clientWidth-20)/560));
    x=12;y=10;
  }else{
    x=(board.clientWidth-1400*z)/2;y=(board.clientHeight-height*z)/2;
  }
  paint(readable!==true);
}
function zoom(f,cx=board.clientWidth/2,cy=board.clientHeight/2){
  auto=false;
  const next=Math.max(Math.min(.12,fitZoom),Math.min(2.4,z*f));
  x=cx-(cx-x)*next/z; y=cy-(cy-y)*next/z;z=next;paint(true);
}
$('fit').onclick=fit;
$('out').onclick=()=>zoom(.8);
$('in').onclick=()=>zoom(1.25);
board.onwheel=e=>{
  e.preventDefault();
  const box=board.getBoundingClientRect();
  zoom(Math.exp(-Math.sign(e.deltaY)*.14),e.clientX-box.left,e.clientY-box.top);
};
board.oncontextmenu=e=>e.preventDefault();
board.onpointerdown=e=>{
  if(!e.isPrimary)return;
  if(travel){
    const matrix=new DOMMatrix(getComputedStyle(tree).transform);
    x=matrix.e;y=matrix.f;z=matrix.a;paint();
  }
  moved=false;drag={id:e.pointerId,x,y,sx:e.clientX,sy:e.clientY};
  if(e.button!==0)e.preventDefault();
};
window.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const dx=e.clientX-drag.sx,dy=e.clientY-drag.sy;
  if(!moved&&Math.hypot(dx,dy)<4)return;
  moved=true;auto=false;
  if(!board.hasPointerCapture(e.pointerId))board.setPointerCapture(e.pointerId);
  x=drag.x+dx;y=drag.y+dy;paint();
});
for(const event of ['pointercancel','pointerup','blur'])window.addEventListener(event,()=>{drag=null;});
board.onkeydown=e=>{
  const d={ArrowUp:[0,42],ArrowDown:[0,-42],ArrowLeft:[42,0],ArrowRight:[-42,0]}[e.key];
  if(d){auto=false;x+=d[0];y+=d[1];paint();}
  else if(e.key==='Home')fit();
  else if(['+','=','-'].includes(e.key))zoom(e.key==='-'?.8:1.25);
  else return;
  e.preventDefault();
};
tree.onclick=e=>{
  const node=e.target.closest('button');
  if(!node||(e.detail&&moved))return;
  const [name,brand,type,year,status,price]=gear[node.dataset.key];
  const field=type==='机身'?'camera':'lens';
  const count=shooting.filter(r=>r[field]===name).length;
  $('info').innerHTML='<small>'+brand+' / '+type+'</small><h2>'+name+'</h2><dl>'+
    [['状态',status],['购入年份',year||'待购'],[year?'购入价格':'参考价格','¥'+number(price)],['拍摄次数',number(count)]].map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')+
    '</dl>'+(count?'<a class="link" href="analytics.html?standalone=1">查看拍摄分析 →</a>':'');
  const link=$('info').querySelector('a');
  if(link&&self!==parent)link.onclick=event=>{
    event.preventDefault();
    drawer.close();
    parent.postMessage({type:'rc-studio-route',id:'analytics'},location.origin);
  };
  drawer.showModal();
};
$('close').onclick=()=>drawer.close();
drawer.onclick=e=>{if(e.target===drawer&&e.clientX<drawer.getBoundingClientRect().left)drawer.close();};
new ResizeObserver(()=>{if(auto)fit(true);}).observe(board);
fit(true);
