// Real anchors leave the entire portfolio readable without scripting.
for (const section of document.querySelectorAll('[data-index]')) {
  const rail=section.querySelector('.cue-list')
  const links=[...rail.querySelectorAll('a')]
  const panels=links.map(a=>document.getElementById(a.hash.slice(1)))
  const reduce=matchMedia('(prefers-reduced-motion:reduce)')
  const film=section.querySelector('#cluely iframe')
  const source=film?.getAttribute('src')
  let active=-1
  function choose(i){
    if(i===active||i<0)return
    if(film && active===0)film.removeAttribute('src')
    if(film && i===0 && !film.hasAttribute('src'))film.src=source
    panels.forEach((panel,j)=>{
      panel.hidden=j!==i
      links[j].setAttribute('aria-expanded',String(j===i))
      links[j].setAttribute('aria-controls',panel.id)
    })
    rail.style.setProperty('--position',String(i))
    if(active>=0&&!reduce.matches)panels[i].animate(
      [{opacity:.15,transform:'translateX('+Math.sign(i-active)*14+'px)'},{opacity:1,transform:'translateX(0)'}],
      {duration:280,easing:'ease-out'})
    active=i
  }
  function deepLink(){
    const target=document.getElementById(location.hash.slice(1))
    const i=panels.findIndex(panel=>target&&panel.contains(target))
    if(i<0)return
    choose(i)
    section.scrollIntoView({behavior:'instant'})
  }
  rail.style.setProperty('--total',links.length)
  links.forEach((link,i)=>{
    link.onclick=e=>{
      if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return
      e.preventDefault()
      choose(i)
      if(location.hash && panels.some(x=>'#'+x.id===location.hash))
        history.replaceState(null,'',link.hash)
    }
    link.onkeydown=e=>{
      const dest={ArrowRight:(i+1)%links.length,ArrowLeft:(i+links.length-1)%links.length,Home:0,End:links.length-1}
      if(!(e.key in dest))return
      e.preventDefault()
      const next=links[dest[e.key]]
      next.focus({preventScroll:true});next.click()
    }
  })
  rail.ondragstart=e=>e.preventDefault()
  let start
  rail.addEventListener('pointerdown',e=>{
    if(e.isPrimary&&e.button===0)start=e.clientX
  })
  rail.addEventListener('pointermove',e=>{
    if(start==null||!e.buttons||Math.abs(e.clientX-start)<7)return
    rail.setPointerCapture(e.pointerId)
    const r=rail.getBoundingClientRect()
    choose(Math.max(0,Math.min(links.length-1,Math.floor((e.clientX-r.left)*links.length/r.width))))
  })
  rail.onpointerup=rail.onpointercancel=rail.onlostpointercapture=()=>{start=null}
  section.classList.add('indexed')
  deepLink()
  if(active===-1)choose(0)
  addEventListener('hashchange',deepLink)
}

