'use strict';
const byId = id => document.getElementById(id);
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const action = byId('action');
const reset = byId('reset');
const views = ['front','side'];
const scans = views.map(name => {
  const image = new Image();
  image.src = name+'.png';
  byId(name).disabled = true;
  return image;
});
let engine, fault, side = 0, step = 0, baseline;
const percent = n => (100*n).toFixed(2)+'%';

// March the binary mask on its own grid. CT and contours share voxel centres.
function outline(data, width, bit, color) {
  const edges = [[],[3,0],[0,1],[3,1],[1,2],[3,0,1,2],[0,2],[3,2],
    [2,3],[2,0],[0,1,2,3],[2,1],[1,3],[1,0],[0,3],[]];
  const segments = new Map();
  const at = (x,y) => (x<0||y<0||x>=width||y>=63) ? 0 : Number(!!(data[y*width+x]&bit));
  for(let y=-1;y<63;y++) for(let x=-1;x<width;x++){
    const code = at(x,y)+2*at(x+1,y)+4*at(x+1,y+1)+8*at(x,y+1);
    const pair = edges[code];
    if(!pair.length) continue;
    const k = (y*2+1)*2048+x*2+1;
    const vertex = [k+1,k+2050,k+4097,k+2048];
    for(let i=0;i<pair.length;i+=2){
      const a=vertex[pair[i]], b=vertex[pair[i+1]];
      for(const [p,q] of [[a,b],[b,a]]){
        if(!segments.has(p)) segments.set(p,[]);
        segments.get(p).push(q);
      }
    }
  }
  const path = new Path2D();
  for(const start of segments.keys()){
    let p=start, first=true;
    while(segments.has(p)){
      const x=(p%2048)*1.5, y=Math.floor(p/2048)*canvas.height/126;
      if(first) path.moveTo(x,y); else path.lineTo(x,y);
      first=false;
      const next=segments.get(p).find(q=>segments.has(q));
      segments.delete(p);
      p=next;
    }
    path.closePath();
  }
  ctx.fillStyle=color+'1a'; ctx.fill(path,'evenodd');
  ctx.lineJoin='round'; ctx.setLineDash(bit===1?[]:[13,8]);
  ctx.strokeStyle='#03101cb0';ctx.lineWidth=7;ctx.stroke(path);
  ctx.strokeStyle=color;ctx.lineWidth=4;ctx.stroke(path);
}
function draw(){
  const width = side?240:352;
  canvas.width=width*3;
  const ptr=engine.section(side);
  const data=new Uint8Array(engine.memory.buffer,ptr,width*63);
  ctx.drawImage(scans[side],0,0);
  outline(data,width,1,'#54f4dc');
  outline(data,width,2,'#ffc567');
  views.forEach((id,i)=>byId(id).setAttribute('aria-pressed',String(i===side)));
  canvas.setAttribute('aria-label',(side?'Side':'Front')+' CT section. Clinical reference in solid teal. Dashed amber AI outline '+(step===1||step===2?'shifted five slices.':'in its original position.'));
}
function show(n){
  const score=engine.dice();
  let z=0;
  if(n!==1) z=engine.detect();
  if(n===0) baseline=score;
  if(n===2&&z!==-5 || n!==1&&n!==2&&(z!==0||score!==baseline)) throw Error('Control failed');
  step=n;
  const [state,title,note,next]=[
   ['Original masks','Start with the real difference','The two outlines already differ. Shift a copy of the AI mask by five slices (12.5 mm) while the clinical reference stays fixed.','Shift AI mask +5'],
   ['Synthetic error','The AI outline moved','Overlap fell from '+percent(baseline)+' to '+percent(score)+'. Run the Rust check to search for the offset across the whole volume.','Run Rust check'],
   ['Alignment failed','Offset found · '+(-z)+' slices','The best correction is '+(z*2.5).toFixed(1).replace('-','−')+' mm. The shift clipped one slice. Restore from the saved mask to recover every pixel.','Restore original'],
   ['Alignment restored','Original mask verified','Overlap recovered from '+percent(fault||0)+' to '+percent(score)+'. Every mask value matches the original. The real boundary differences remain.','Repeat test']
  ][n];
  byId('state').textContent=state;
  byId('read').classList.toggle('fault',n===1||n===2);
  byId('score').textContent=percent(score);
  byId('title').textContent=title;
  byId('note').textContent=note;
  action.textContent=next;
  reset.disabled=n===0;
  document.querySelectorAll('li').forEach((li,i)=>i===step?li.setAttribute('aria-current','step'):li.removeAttribute('aria-current'));
  draw();
}
function fail(){
  action.disabled=reset.disabled=true;
  views.forEach(id=>byId(id).disabled=true);
  byId('state').textContent='Check unavailable';
  byId('score').textContent='—';
  byId('title').textContent='Could not verify the test';
  byId('note').textContent='Reload the page or watch the recording below.';
  action.textContent='Unavailable';
}
async function start(){
  const response=await fetch('check.wasm');
  if(!response.ok) throw Error();
  const {instance}=await WebAssembly.instantiate(await response.arrayBuffer());
  engine=instance.exports;
  await Promise.all(scans.map(img=>img.decode()));
  views.forEach((id,i)=>{
    byId(id).disabled=false;
    byId(id).onclick=()=>{side=i;draw()};
  });
  action.onclick=()=>{
    try{
      if(step===0||step===3){engine.inject();fault=engine.dice();show(1)}
      else if(step===1) show(2);
      else {engine.restore();show(3)}
    }catch(e){fail()}
  };
  reset.onclick=()=>{try{engine.restore();side=0;show(0)}catch(e){fail()}};
  show(0);
  action.disabled=false;
}
start().catch(fail);
