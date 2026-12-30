// Align ink, not the font em box. Preserve typographic baselines on text rows.
(() => {
  const ctx=document.createElement('canvas').getContext('2d');
  if(!ctx)return;
  function centerLabels(){
    const glyphs=document.querySelectorAll('.alignment-grid text[data-center]');
    const positions=Array.from(glyphs,el=>{
      const s=getComputedStyle(el);
      ctx.font=s.fontWeight+' '+s.fontSize+' '+s.fontFamily;
      ctx.textBaseline='alphabetic';
      const ink=ctx.measureText(el.textContent);
      return Number(el.dataset.center)+(ink.actualBoundingBoxAscent-ink.actualBoundingBoxDescent)/2;
    });
    glyphs.forEach((el,i)=>{
      if(Number.isFinite(positions[i]))el.setAttribute('y',String(positions[i]));
    });
  }
  centerLabels();
  document.fonts.ready.then(centerLabels);
  document.fonts.addEventListener('loadingdone',centerLabels);
})();