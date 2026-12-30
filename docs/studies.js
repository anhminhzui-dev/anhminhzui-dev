(() => {
  const one = s => document.querySelector(s)
  const mast = one('#mast')
  const anchors = Array.from(mast.querySelectorAll('div a'))
  const chapters = anchors.map(a=>one(a.hash))
  function navigation(){
    mast.classList.toggle('solid',scrollY>60)
    const current=scrollY+innerHeight>=document.documentElement.scrollHeight-4?chapters.length-1:chapters.findLastIndex(el=>el.getBoundingClientRect().top<innerHeight*.33)
    anchors.forEach((a,i)=>{if(i===current)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')})
  }
  navigation()
  addEventListener('scroll',navigation,{passive:true})
  const selector=one('#selector'), buttons=Array.from(selector.children)
  const studies=buttons.map(b=>document.getElementById(b.dataset.study))
  const screen=one('#featured'), method=one('#method')
  const title=one('#hero-title'), caption=one('#caption'), motion=matchMedia('(prefers-reduced-motion:reduce)')
  const videos=studies.map(s=>s.querySelector('video'))
  let index=0
  for (const study of studies) {
    const back=document.createElement('a')
    back.textContent='↑ Back to project'
    back.className='return-link'
    back.href='#main'
    study.append(back)
  }
  const details=open=>{
    studies.forEach((s,i)=>s.hidden=!open||i!==index)
    method.setAttribute('aria-expanded',String(open))
    method.textContent=open?'Close notes':'Breakdown'
  }
  const folio=one('.folio'), fit=one('#fit'),meter=one('#ruler input'),ruler=one('#ruler')
  const playback=one('[aria-controls="featured"]')
  const aperture=one('.edition svg')
  const words=[['Mitral','Valve'],['Liver','CT'],['Laying','Hen']]
  let pending=null
  const clock=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(Math.floor(s%60)).padStart(2,'0')
  function update(){
    if(pending!==null||!Number.isFinite(screen.duration)||!screen.duration)return
    const u=screen.currentTime/screen.duration
    meter.value=String(index*1000+Math.round(999*u))
    ruler.style.setProperty('--at',(index+u)*100/3+'%')
    one('#ruler output').textContent=clock(screen.currentTime)
    meter.setAttribute('aria-valuetext',title.textContent+', '+clock(screen.currentTime)+' of '+clock(screen.duration))
    if(!motion.matches)aperture.style.transform='rotate('+Math.round(360*u)+'deg)'
  }
  function full(value){
    folio.classList.toggle('full',value)
    fit.setAttribute('aria-pressed',String(value))
    fit.setAttribute('aria-label',value?'Return to title view':'Show full frame')
    update()
  }
  fit.onclick=()=>full(!folio.classList.contains('full'))
  fit.hidden=false
  function seek(){
    if(pending===null||!Number.isFinite(screen.duration)||screen.readyState<1)return
    screen.currentTime=Math.min(pending*screen.duration,Math.max(0,screen.duration-.04))
    pending=null;update()
  }
  screen.addEventListener('loadedmetadata',()=>{seek();update()})
  screen.addEventListener('timeupdate',update)
  function select(i,animate=true,seekAt=null){
    const button=buttons[i],study=studies[i],video=videos[i]
    const changed=i!==index
    pending=seekAt
    if(changed){
      const play=!screen.paused&&seekAt===null
      screen.pause()
      screen.poster=video.poster
      screen.replaceChildren(...Array.from(video.querySelectorAll('source'),s=>s.cloneNode()))
      screen.load()
      if(play)screen.play().catch(()=>{})
    }
    index=i
    folio.dataset.current=String(i)
    one('#try').href=one('#launch').href=study.querySelector('.actions a').href
    one('#launch').setAttribute('aria-label','Open interactive '+button.dataset.label)
    method.href='#'+study.id
    method.setAttribute('aria-controls',study.id)
    title.textContent=button.lastElementChild.firstChild.textContent
    typeset(title,words[i])
    one('#counter').textContent='0'+(i+1)+' / 03'
    caption.textContent=button.dataset.caption
    buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)))
    if(changed&&animate&&!motion.matches){
      const ease={duration:590,easing:'cubic-bezier(.2,.7,.15,1)'}
      one('#launch').animate([{clipPath:'inset(0 0 0 90%)'},{clipPath:'inset(0)'}],ease)
      title.querySelectorAll('path').forEach((p,k)=>{
        p.style.transformBox='fill-box';p.style.transformOrigin='bottom'
        p.animate([{scale:'1 0'},{scale:'1 1'}],{...ease,delay:k*25,fill:'backwards'})
      })
    }
    details(false);seek();update()
  }
  ruler.hidden=selector.hidden=false
  const step=d=>select((index+d+buttons.length)%buttons.length)
  buttons.forEach((b,i)=>b.onclick=()=>select(i))
  folio.onkeydown=e=>{
    if(e.key==='Escape'){full(false);return}
    if(e.target.tagName==='INPUT'||!['ArrowLeft','ArrowRight'].includes(e.key))return
    e.preventDefault();step(e.key==='ArrowLeft'?-1:1)
    if(selector.contains(e.target))buttons[index].focus({preventScroll:true})
  }
  let position
  const strip=one('.frames')
  strip.addEventListener('touchstart',e=>{position=e.touches.length===1?e.touches[0]:null},{passive:true})
  strip.addEventListener('touchend',e=>{
    if(!position)return
    const dx=e.changedTouches[0].clientX-position.clientX,dy=e.changedTouches[0].clientY-position.clientY
    if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5){e.preventDefault();step(dx<0?1:-1)}
    position=null
  },{passive:false})
  meter.oninput=()=>{
    if(!screen.paused)playback.click()
    const v=Number(meter.value)/1000,i=Math.min(2,Math.floor(v))
    if(i!==index)select(i,false,v-i)
    else {pending=v-i;seek()}
    ruler.style.setProperty('--at',v*100/3+'%')
  }
  select(0,false)

  function route(){
    const target=document.getElementById(location.hash.slice(1))
    if(!target)return
    const i=studies.findIndex(s=>s.contains(target))
    if(i>=0){select(i,false);details(true)}
    if(target.id==='work')details(true)
    if(target.id==='main')details(false)
    if(i>=0||target.id==='work'||target.id==='main')target.scrollIntoView({behavior:'instant'})
  }
  method.onclick=e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
    e.preventDefault()
    const open=studies[index].hidden
    details(open)
    if(open){const heading=studies[index].querySelector('h3');heading.tabIndex=-1;heading.focus({preventScroll:true});studies[index].scrollIntoView({behavior:motion.matches?'instant':'smooth'})}
  }
  route()
  addEventListener('hashchange',route)

  const run = one('#recheck')
  run.hidden = false
  run.addEventListener('click', async () => {
    const report = one('#result')
    run.disabled = true
    report.textContent = 'Reading the saved measurements…'
    try {
      const response = await fetch(one('#counts').href)
      if (!response.ok) throw Error()
      const [header,...lines] = (await response.text()).trim().split(/\r?\n/)
      if (header !== 'slice_1based,reference_pixels,ai_pixels,intersection_pixels,xor_pixels,footprint_reference_pixels,footprint_ai_pixels,footprint_mass_pixels' || lines.length !== 63) throw Error()
      let total = 0, common = 0, peak = 0, slice = 0
      lines.forEach((line,i) => {
        const values = line.split(',')
        if (values.length !== 8 || values.some(v => !/^\d+$/.test(v) || +v > 512 * 512)) throw Error()
        const [n,reference,ai,both,only] = values.map(Number)
        if (n !== i+1 || both > Math.min(ai,reference) || only !== reference+ai-2*both || only+both > 512*512) throw Error()
        total += ai+reference
        common += both
        if (only > peak) { peak = only; slice = n }
      })
      if (!total) throw Error()
      report.textContent = '63 slices checked. Dice overlap ' + (200*common/total).toFixed(2) + '%. The largest difference is on slice ' + slice + ' (' + peak.toLocaleString('en-US') + ' pixels).'
      run.textContent = 'Run again'
    } catch {
      report.textContent = 'Unable to verify the counts. Download the CSV to inspect the data.'
    } finally { run.disabled = false }
  })
})()
