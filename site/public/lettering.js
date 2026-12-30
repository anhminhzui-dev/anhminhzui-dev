// Original capitals on a 100-unit grid. Counters are cut from the same path.
const letters={
 M:[88,'M0 100V0H32L44 52L56 0H88V100H66V38L51 100H37L22 38V100Z'],
 I:[23,'M0 0H23V100H0Z'],
 T:[67,'M0 0H67V21H45V100H22V21H0Z'],
 R:[69,'M0 100V0H35Q66 0 66 30Q66 50 52 56L69 100H44L30 62H23V100ZM23 19V44H32Q43 44 43 31Q43 19 32 19Z'],
 A:[74,'M0 100L21 0H53L74 100H50L47 82H26L23 100ZM29 63H44L36.5 19Z'],
 L:[55,'M0 0H23V79H55V100H0Z'],
 V:[73,'M0 0H24L37 75L49 0H73L52 100H21Z'],
 E:[56,'M0 0H56V20H23V39H51V59H23V80H56V100H0Z'],
 H:[67,'M0 0H23V38H44V0H67V100H44V59H23V100H0Z'],
 N:[69,'M0 0H24L48 57V0H69V100H46L21 42V100H0Z'],
 G:[68,'M67 32H44Q44 18 34 18Q23 18 23 35V65Q23 82 34 82Q45 82 45 67V60H33V43H68V99H55L52 91Q45 102 29 101Q0 101 0 65V37Q0 -1 35 -1Q67 -1 67 32Z'],
 O:[69,'M0 36Q0 -1 34.5 -1Q69 -1 69 36V64Q69 101 34.5 101Q0 101 0 64ZM23 34V66Q23 82 34.5 82Q46 82 46 66V34Q46 18 34.5 18Q23 18 23 34Z'],
 C:[65,'M65 36H43Q43 18 33 18Q23 18 23 35V65Q23 82 33 82Q43 82 43 63H65Q65 101 33 101Q0 101 0 65V35Q0 -1 33 -1Q65 -1 65 36Z'],
 Y:[70,'M0 0H24L35 37L46 0H70L47 61V100H23V61Z'],
 P:[64,'M0 100V0H32Q64 0 64 33Q64 67 32 67H23V100ZM23 19V48H29Q41 48 41 33Q41 19 29 19Z'],
 D:[67,'M0 100V0H30Q67 0 67 38V62Q67 100 30 100ZM23 20V80H29Q44 80 44 61V39Q44 20 29 20Z'],
 U:[67,'M0 0H23V67Q23 81 33.5 81Q44 81 44 67V0H67V67Q67 101 33.5 101Q0 101 0 67Z'],
 S:[63,'M62 30H40Q40 17 31 17Q23 17 23 25C23 41 63 42 63 71Q63 101 31 101Q0 101 0 68H22Q22 83 32 83Q40 83 40 74C40 58 1 57 1 28Q1 -1 32 -1Q62 -1 62 30Z'],
 F:[55,'M0 0H55V21H23V41H51V61H23V100H0Z'],
 X:[71,'M0 0H25L36 30L47 0H71L49 49L71 100H46L35 69L24 100H0L22 50Z'],
 ' ':[19,'']
}
const ns='http://www.w3.org/2000/svg'
function svgNode(tag,props){
 const node=document.createElementNS(ns,tag)
 for(const key in props)node.setAttribute(key,props[key])
 return node
}
function typeset(el,words){
 const art=document.createElement('span')
 art.className='lettering'
 art.setAttribute('aria-hidden','true')
 for (const line of words){
   const svg=svgNode('svg',{preserveAspectRatio:'none',fill:'currentColor','fill-rule':'evenodd'})
   let x=0,prev=''
   for(const letter of line.toUpperCase()){
     const [width,d]=letters[letter]
     x+=({VA:-15,AV:-15,LV:-9,LA:-2,TA:-6,RA:-2,VO:-2}[prev+letter]||0)
     if(d)svg.append(svgNode('path',{d,transform:'translate('+x+' 0)'}))
     x+=width+5;prev=letter
   }
   svg.setAttribute('viewBox','0 -1 '+(x-5)+' 102')
   art.append(svg)
 }
 const sr=document.createElement('span')
 sr.className='visually-hidden'
 sr.textContent=el.textContent
 el.replaceChildren(sr,art)
}
typeset(document.querySelector('.byline h1'),['Minh Vo'])
typeset(document.querySelector('.home'),['MV'])
for(const [selector,text] of [['#products-title','AI products'],['#research-title','Research'],['#vfx-title','Visual effects'],['#resume-title','Experience'],['#contact-title','Contact Minh']]){
 const el=document.querySelector(selector)
 typeset(el,[text])
 el.classList.add('display-type')
}
