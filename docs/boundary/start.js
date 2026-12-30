(()=>{
 const opening=document.getElementById('opening'), film=opening.querySelector('.film');
 function scroll(){
  const t=Math.max(0,Math.min(1,-opening.getBoundingClientRect().top/opening.clientHeight));
  opening.style.setProperty('--scroll',t);
 }
 scroll();
 window.addEventListener('scroll',scroll,{passive:true});
 window.addEventListener('resize',scroll);
 const observer=new IntersectionObserver(([v])=>{
   if(!v.isIntersecting)return;
   observer.disconnect();
   const canvas=film.querySelector('canvas');
   if(!canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'}))return;
   const art=document.createElement('script');
   art.src='boundary/art.js';
   document.head.append(art);
 });
 observer.observe(opening);
})();
