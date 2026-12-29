'use strict';
const $ = id => document.getElementById(id);
const number = n => n.toLocaleString('zh-CN');
const gear = [
  ['α7 III','Sony','机身',2024,'已售',8100],
  ['FE 50mm F1.8','Sony','镜头',2024,'已售',1099],
  ['α7 IV','Sony','机身',2025,'持有',13900],
  ['28–200mm F2.8–5.6','Tamron','镜头',2025,'持有',4390],
  ['α7C','Sony','机身',2026,'持有',4200],
  ['AF 40mm F2','TTArtisan','镜头',2026,'持有',690],
  ['α7CR','Sony','机身',0,'心愿',17900],
  ['FE 35mm F1.4 GM','Sony','镜头',0,'心愿',8990]
];
const shooting = [];
let seed = 67;
function rand(n) {
  seed = (seed*16807)%2147483647;
  return Math.floor(seed/2147483647*n);
}
for (let y=2024;y<=2026;y++) {
  for (let m=1;m<=12;m++) {
    const days = new Date(y,m,0).getDate();
    for(let day=1;day<=days;day++) {
      const date = new Date(y,m-1,day);
      if(rand(10) > (date.getDay()%6===0 ? 6 : 2)) continue;
      const count = 3+rand(36+(y-2024)*16+(m===10?65:0));
      for(let i=0;i<count;i++) {
        const camera = y===2024 ? 0 : y===2025 || rand(10)<5 ? 2 : 4;
        const lens = camera===0 ? 1 : camera===4 && rand(5) ? 5 : 3;
        const focal = lens===1?50:lens===5?40:[28,35,50,70,85,135,200][rand(7)];
        const raw = rand(10)<7, jpg = !raw || rand(10)<6;
        const hour = (rand(12)+rand(10)+5)%24;
        shooting.push({year:String(y),month:m+' 月',day:m+'/'+day,hour:hour+' 时',
          weekday:'日一二三四五六'[date.getDay()],camera:gear[camera][0],lens:gear[lens][0],
          focal:focal+' mm',iso:'ISO '+[100,200,400,800,1600,3200,6400][Math.min(6,rand(4)+(hour<7||hour>18?3:0))],
          aperture:'F'+(lens===3?[5.6,8,11][rand(3)]:[2,2.8,4,5.6,8][rand(5)]),
          raw,jpg,format:raw?(jpg?'RAW + JPEG':'RAW'):'JPEG',mb:(raw?32:0)+(jpg?8:0),
          gps:rand(10)<3,flash:rand(10)===0});
      }
    }
  }
}
const htmlRoot = document.documentElement;
if (self !== parent && location.protocol !== 'file:') {
  const shell = parent.document.documentElement;
  const sync = () => { htmlRoot.dataset.theme = shell.dataset.theme; };
  sync();
  new MutationObserver(sync).observe(shell,{attributes:true,attributeFilter:['data-theme']});
} else htmlRoot.dataset.theme = new URLSearchParams(location.search).get('theme') || 'light';
