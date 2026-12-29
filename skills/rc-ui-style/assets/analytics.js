'use strict';
const tabs=['总览','器材与组合','曝光与焦距','拍摄时间','文件与质量'];
const colors=['#227d70','#dc7946','#6287c6','#a486be'];
const nav=document.querySelector('nav'),filters={},charts=$('charts');
let active=0;
const counts=(data,key)=>data.reduce((out,r)=>{out[r[key]]=(out[r[key]]||0)+1;return out;},{});
const percent=(n,t)=>t?(100*n/t).toFixed(1)+'%':'—';
function panel(title,html,wide=false){
  return '<section class="'+(wide?'wide':'')+'"><h2>'+title+'</h2>'+html+'</section>';
}
function pick(key,value){return ' data-field="'+key+'" data-value="'+value+'"';}
function rank(rows,key,title,sort=true){
  let list=Object.entries(counts(rows,key));
  if(sort)list.sort((a,b)=>b[1]-a[1]);
  const max=Math.max(1,...list.map(p=>p[1]));
  return panel(title,list.map(([label,n],i)=>'<button class="rank"'+pick(key,label)+'><span>'+label+'</span><b>'+number(n)+'</b><i style="--size:'+n/max*100+'%;--tint:'+colors[i%4]+'"></i></button>').join(''));
}
function bars(rows,key,labels,title){
  const series=counts(rows,key),max=Math.max(1,...Object.values(series));
  return panel(title,'<div class="bars">'+labels.map(l=>{
    const n=series[l]||0;
    return '<button '+pick(key,l)+' title="'+l+' · '+number(n)+' 次" aria-label="'+l+' '+n+' 次" '+(!n?'disabled':'')+'><i style="height:'+n/max*82+'%"></i><span>'+l.replace(' 月','').replace(' 时','')+'</span></button>';
  }).join('')+'</div>');
}
function line(rows,key,title){
  const pairs=Object.entries(counts(rows,key)).sort((a,b)=>parseFloat(a[0].replace('ISO ',''))-parseFloat(b[0].replace('ISO ','')));
  const top=Math.max(1,...pairs.map(p=>p[1]));
  const points=pairs.map((p,i)=>[pairs.length===1?250:24+452*i/(pairs.length-1),125-p[1]/top*110]);
  let path='M'+points[0];
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1],[xx,yy]=points[i],mid=(x+xx)/2;
    path+=' C'+mid+','+y+' '+mid+','+yy+' '+xx+','+yy;
  }
  return panel(title,'<svg class="curve" viewBox="0 0 500 140" aria-hidden="true"><path d="'+path+'" stroke="currentColor" stroke-width="3" fill="none"/>'+points.map(p=>'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="5" fill="currentColor"/>').join('')+'</svg><div class="chips">'+pairs.map(([k,v])=>'<button '+pick(key,k)+'>'+k+' · '+number(v)+'</button>').join('')+'</div>');
}
function calendar(rows){
  const years=Array.from(new Set(rows.map(r=>r.year)));
  return panel('全年拍摄日历',years.map(year=>{
    const map=counts(rows.filter(r=>r.year===year),'day');
    let cells='',date=new Date(+year,0,1);
    const shift=(date.getDay()+6)%7;
    for(let i=0;date.getFullYear()===+year;i++,date.setDate(date.getDate()+1)){
      const day=(date.getMonth()+1)+'/'+date.getDate(),n=map[day]||0;
      cells+='<button aria-label="'+year+'/'+day+' · '+n+' 次" title="'+year+'/'+day+' · '+n+' 次" data-date="'+year+'"'+pick('day',day)+' style="grid-area:'+((i+shift)%7+1)+'/'+(Math.floor((i+shift)/7)+1)+';--heat:'+Math.min(100,12+n*1.15)+'%" '+(!n?'disabled':'')+'></button>';
    }
    return '<div class="calendar-line"><b>'+year+'</b><div class="calendar">'+cells+'</div></div>';
  }).join(''),true);
}
function render(){
  const rows=shooting.filter(r=>Object.entries(filters).every(([key,v])=>r[key]===v));
  const n=rows.length,raw=rows.filter(r=>r.raw).length,jpg=rows.filter(r=>r.jpg).length;
  $('period').value=filters.year||'';
  nav.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(active===i)));
  $('filters').innerHTML=Object.entries(filters).map(([k,v])=>'<button data-remove="'+k+'">'+({hour:'时段 ',weekday:'星期',day:'日期 ',year:'年份 '}[k]||'')+v+' ×</button>').join('')+(Object.keys(filters).length?'<button id="clear">清除筛选</button>':'');
  const stats=[['逻辑拍摄',number(n)],['物理文件',number(raw+jpg)],['含 RAW 的拍摄',percent(raw,n)],['存储量',(rows.reduce((s,r)=>s+r.mb,0)/1000).toFixed(2)+' GB']];
  let html='<div class="metrics wide">'+stats.map(([k,v])=>'<div><small>'+k+'</small><b>'+v+'</b></div>').join('')+'</div>';
  const months=Array.from({length:12},(_,i)=>i+1+' 月');
  const formats=()=>panel('物理文件格式','<div class="format"><div class="donut" style="--split:'+100*raw/(raw+jpg)+'%"><b>'+number(raw+jpg)+'</b></div><div>RAW　'+number(raw)+'<br>JPEG　'+number(jpg)+'</div></div>');
  if(!n)html+=panel('没有匹配的拍摄记录','请移除筛选条件。',true);
  else if(active===0)html+=bars(rows,'month',months,'按月份汇总 · 次')+rank(rows,'camera','常用机身')+bars(rows,'year',['2024','2025','2026'],'年度拍摄量 · 次')+formats();
  else if(active===1){
    const cameras=Object.keys(counts(rows,'camera')),lenses=Object.keys(counts(rows,'lens'));
    html+=rank(rows,'camera','机身使用量')+rank(rows,'lens','镜头使用量')+panel('机身 × 镜头','<div class="table"><table><thead><tr><th>拍摄次数</th>'+lenses.map(l=>'<th>'+l+'</th>').join('')+'</tr></thead><tbody>'+cameras.map(c=>'<tr><th>'+c+'</th>'+lenses.map(l=>{
      const val=rows.filter(r=>r.camera===c&&r.lens===l).length;
      return '<td><button data-body="'+c+'" '+pick('lens',l)+' style="--heat:'+Math.min(50,8+val/n*75)+'%" '+(!val?'disabled':'')+'>'+number(val)+'</button></td>';
    }).join('')+'</tr>').join('')+'</tbody></table></div>',true);
  } else if(active===2)html+=line(rows,'focal','等效焦距')+line(rows,'iso','感光度')+rank(rows,'aperture','光圈');
  else if(active===3)html+=calendar(rows)+bars(rows,'hour',Array.from({length:24},(_,i)=>i+' 时'),'拍摄时段 · 次')+bars(rows,'weekday',Array.from('一二三四五六日'),'星期分布 · 次');
  else html+=formats()+rank(rows,'format','拍摄文件组合')+panel('EXIF 元数据完整度',['机身','镜头','焦距','GPS'].map((k,i)=>'<p>'+k+'　'+percent(i===3?rows.filter(r=>r.gps).length:n,n)+'</p>').join(''),true);
  charts.innerHTML=html;
}
tabs.forEach((name,i)=>{
  const b=document.createElement('button');b.textContent=name;b.onclick=()=>{active=i;render();};nav.append(b);
});
$('period').onchange=e=>{delete filters.day;if(e.target.value)filters.year=e.target.value;else delete filters.year;render();};
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const {field,value,remove,date,body}=b.dataset;
  if(b.id==='clear')Object.keys(filters).forEach(k=>delete filters[k]);
  else if(remove){delete filters[remove];if(remove==='year')delete filters.day;}
  else if(field){filters[field]=value;if(date)filters.year=date;if(body)filters.camera=body;}
  else return;
  render();
});
render();
