'use strict';
const $=id=>document.getElementById(id), dialog=document.querySelector('dialog');
const groups=['常用预设','交付版本','自定义'];
const key='rc-ui-composer-demo-v1';
const root=document.documentElement;
if(self!==parent&&location.protocol!=='file:'){
  const shell=parent.document.documentElement;
  const sync=()=>root.dataset.theme=shell.dataset.theme;
  sync();new MutationObserver(sync).observe(shell,{attributes:true,attributeFilter:['data-theme']});
}
const factory=(id,name,group,res,crf,codec='H.265')=>({id,name,group,settings:{res,crf,codec,color:'跟随源文件',ext:'MP4',mode:'CRF',mb:99,suffix:'_out'}});
const defaults=[factory(1,'原画归档',0,'2160p',18),factory(2,'日常剪辑',0,'1080p',23),factory(3,'移动端预览',1,'720p',28,'H.264'),factory(4,'社交分享',1,'1080p',20,'H.264')];
let presets=structuredClone(defaults),folded=[],rows=[],draft,base,current=0,dragId,frame;
try{const saved=JSON.parse(localStorage.getItem(key));if(saved?.presets?.length){presets=saved.presets;folded=saved.folded;}}catch{}
const fields=Object.keys(defaults[0].settings);
const preset=id=>presets.find(p=>p.id===id);
const hash=s=>JSON.stringify(fields.filter(k=>k!==(s.mode==='CRF'?'mb':'crf')).map(k=>s[k]));
const same=(a,b)=>hash(a)===hash(b);
const tint=id=>'hsl('+(157+(id%7)*13)+' 49% 45%)';
const summary=s=>[s.codec,s.res,s.mode==='CRF'?'CRF '+s.crf:s.mb+' MB'].join(' · ');
const say=t=>$('notice').textContent=t;
function persist(){try{localStorage.setItem(key,JSON.stringify({presets,folded}));}catch{say('浏览器未允许保存，当前会话仍可使用。');}}
function init(){
  rows=['林间晨光','海岸航拍','雪山延时','街角慢镜','湖畔日落'].map((name,i)=>{
    const id=[2,1,2,3,4][i];
    return {name,id,checked:i===0,settings:{...preset(id).settings}};
  });
  inspect(0);library();
}
function inspect(i){
  current=i;base=rows[i].id;draft={...rows[i].settings};
  fields.forEach(k=>$(k).value=draft[k]);paint();
}
function move(id,group,before){
  if(before===id)return;
  const p=preset(id);if(!p)return;
  presets=presets.filter(x=>x!==p);p.group=group;
  const pos=presets.findIndex(x=>x.id===before);
  presets.splice(pos<0?presets.length:pos,0,p);
  folded=folded.filter(x=>x!==group);persist();library();
  $('presets').querySelector('[data-id="'+id+'"]')?.focus();
}
function library(){
  const list=$('presets');list.replaceChildren();
  const q=$('search').value.trim().toLowerCase();
  groups.forEach((title,g)=>{
    const head=document.createElement('button');head.className='group';
    const open=q||!folded.includes(g);
    head.textContent=(open?'▾ ':'▸ ')+title;
    head.setAttribute('aria-expanded',String(!!open));head.dataset.group=g;
    head.onclick=()=>{folded=folded.includes(g)?folded.filter(x=>x!==g):[...folded,g];persist();library();};
    list.append(head);
    if(!open)return;
    const items=presets.filter(p=>p.group===g);
    items.forEach((p,i)=>{
      if(!(p.name+' '+summary(p.settings)).toLowerCase().includes(q))return;
      const b=document.createElement('button');b.className='preset';b.draggable=true;b.dataset.id=p.id;b.dataset.group=g;
      b.style.setProperty('--tone',tint(p.id));
      b.title='应用预设 · 拖动排序或按 Alt + ↑↓，加 Shift 跨组';
      const name=document.createElement('strong'),info=document.createElement('small');
      name.textContent=p.name;info.textContent=summary(p.settings);b.append(name,info);
      b.ondragstart=e=>{dragId=p.id;e.dataTransfer.setData('text/plain',String(dragId));};
      b.ondragend=()=>dragId=null;
      b.onkeydown=e=>{
        if(!e.altKey||!['ArrowUp','ArrowDown'].includes(e.key))return;
        e.preventDefault();const d=e.key==='ArrowUp'?-1:1;
        if(e.shiftKey)move(p.id,Math.max(0,Math.min(2,g+d)));
        else if(items[i+d])move(p.id,g,items[d===1?i+2:i-1]?.id);
      };
      b.onclick=()=>{
        base=p.id;draft={...p.settings};fields.forEach(k=>$(k).value=draft[k]);apply();
      };
      list.append(b);
    });
  });schedule();
}
$('presets').ondragover=e=>e.preventDefault();
$('presets').ondrop=e=>{
  e.preventDefault();const b=e.target.closest('button');
  if(b&&dragId)move(dragId,+b.dataset.group,+b.dataset.id);
  dragId=null;
};
function apply(){
  rows.filter(r=>r.checked).forEach(r=>{r.settings={...draft};r.id=base;});
  say(rows.some(r=>r.checked)?'已更新勾选素材。连线表示参数匹配。':'未勾选素材，仅调整右栏草稿。');paint();
}
function paint(){
  $('crfValue').value=draft.crf;
  $('quality').hidden=draft.mode!=='CRF';$('budget').hidden=draft.mode==='CRF';
  $('source').textContent=preset(base).name+(same(draft,preset(base).settings)?'':' · 已调整');
  $('preview').textContent=rows[current].name+draft.suffix+'.'+draft.ext.toLowerCase();
  $('total').textContent='已选 '+rows.filter(r=>r.checked).length+' / '+rows.length;
  const queue=$('queue');
  rows.forEach((r,i)=>{
    let el=queue.children[i];
    if(!el){
      el=document.createElement('div');el.className='clip';
      el.innerHTML='<input type="checkbox"><button><strong></strong><small></small><span></span></button>';
      const box=el.firstChild;box.checked=r.checked;box.setAttribute('aria-label','勾选'+r.name);
      box.onchange=()=>{r.checked=box.checked;paint();};
      el.lastChild.onclick=()=>inspect(i);queue.append(el);
    }
    const p=preset(r.id),linked=same(r.settings,p.settings);
    el.dataset.from=linked?r.id:'';el.dataset.match=same(r.settings,draft);
    el.style.setProperty('--tone',tint(r.id));
    el.querySelector('strong').textContent=r.name+'.mp4';
    el.querySelector('small').textContent=summary(r.settings);
    el.querySelector('span').textContent=(linked?p.name:'自定义')+(el.dataset.match==='true'?' · 匹配':'');
  });schedule();
}
function schedule(){if(!frame)frame=requestAnimationFrame(draw);}
function draw(){
  frame=0;
  const origin=$('space').getBoundingClientRect(),svg=$('wires');
  if(!origin.width||getComputedStyle(svg).display==='none'){svg.replaceChildren();return;}
  const rect=e=>e.getBoundingClientRect();
  let paths='';
  function path(a,b,id,kind){
    const x=a.right-origin.left,y=a.top+a.height/2-origin.top,X=b.left-origin.left,Y=b.top+b.height/2-origin.top;
    const rail=x+(X-x)*(.28+.44*((id-1)%5)/4),bend=Math.sign(Y-y)*Math.min(26,Math.abs(Y-y)/2);
    paths+='<g data-side="'+kind+'" stroke="'+tint(id)+'"><path fill="none" d="M'+x+' '+y+'Q'+rail+' '+y+' '+rail+' '+(y+bend)+'V'+(Y-bend)+'Q'+rail+' '+Y+' '+X+' '+Y+'"/><circle cx="'+x+'" cy="'+y+'" r="3"/><circle cx="'+X+'" cy="'+Y+'" r="3"/></g>';
  }
  const clip=rect($('presets'));
  [...$('queue').children].forEach((el,i)=>{
    const p=$('presets').querySelector('[data-id="'+el.dataset.from+'"]');
    if(p&&rect(p).top>=clip.top-1&&rect(p).bottom<=clip.bottom+1)path(rect(p),rect(el),rows[i].id,'in');
    if(el.dataset.match==='true')path(rect(el),rect($('source')),rows[i].id,'out');
  });
  svg.innerHTML=paths;
}
$('search').oninput=library;
$('presets').onscroll=schedule;
new ResizeObserver(schedule).observe($('space'));
fields.forEach(k=>$(k).oninput=()=>{
  if(!$(k).checkValidity()||k==='mb'&&!$(k).value)return;
  draft[k]=['crf','mb'].includes(k)?+$(k).value:$(k).value;apply();
});
document.querySelectorAll('nav button').forEach((b,i)=>b.onclick=()=>{
  document.querySelectorAll('nav button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
  document.querySelectorAll('.tab').forEach((el,j)=>el.hidden=i!==j);schedule();
});
document.querySelector('nav button').click();
$('save').onclick=()=>openForm(true);
$('overwrite').onclick=()=>openForm(false);
function openForm(create){
  $('prompt').textContent=create?'另存为新预设':'覆盖「'+preset(base).name+'」？';
  $('name').hidden=$('name').disabled=!create;
  $('name').value='';dialog.showModal();
}
$('cancel').onclick=()=>dialog.close();
$('form').onsubmit=e=>{
  e.preventDefault();
  if(!$('name').disabled){
    const name=$('name').value.trim();if(!name)return;
    const id=Math.max(...presets.map(p=>p.id))+1;
    presets.push({name,id,group:2,settings:{...draft}});base=id;
    folded=folded.filter(g=>g!==2);$('search').value='';
    rows.filter(r=>r.checked).forEach(r=>{r.id=id;r.settings={...draft};});
  }else{
    const p=preset(base);
    rows.filter(r=>r.id===base&&same(r.settings,p.settings)).forEach(r=>r.settings={...draft});
    p.settings={...draft};
  }
  dialog.close();persist();library();paint();say('已保存到当前浏览器。');
};
$('reset').onclick=()=>{presets=structuredClone(defaults);folded=[];$('search').value='';$('queue').replaceChildren();persist();init();say('已重置演示。');};
init();

$('connections').onclick=()=>{
  const on=$('rail').classList.toggle('diagram');
  $('connections').setAttribute('aria-pressed',String(on));
  schedule();
};
