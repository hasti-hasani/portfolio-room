// <hasti-hollyhock> follows the nearest [data-bloom-hero] or its parent.
// Set element.progress (0..1) to scrub, or call element.replay().
class HastiHollyhock extends HTMLElement {
  constructor() {
    super()
    this.attachShadow({mode:'open'})
    this.motion = matchMedia('(prefers-reduced-motion: reduce)')
    this.update = this.update.bind(this)
    this.schedule = this.schedule.bind(this)
    this.flowers = []
    
  }

  render() {
    const repeat = (count, draw) => Array.from({length:count}, (_,i)=>draw(i)).join('')
    const veins = repeat(13, i => {
      const x = (i-6)*6.8
      return `<path d="M0 0 Q${x*.28} -39 ${x} ${-84+Math.abs(x)*.54+i%3*3}" stroke="${i%2?'#fff5cd':'#b54a46'}" opacity=".52" stroke-width=".65" fill="none"/>`
    })
    const pollen = repeat(43,i => {
      const a=i*2.4, r=Math.sqrt(i)*1.95
      return `<circle cx="${Math.cos(a)*r}" cy="${Math.sin(a)*r-6}" r="1.85" fill="${i%3?'#ffe5a0':'#ffce60'}" stroke="#ad642d" stroke-width=".45"/>`
    })
    const leaf = (x,y,angle,size) => `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${size})">
      <path d="M0 0 Q-16 -12 -38 4 Q-58 17 -70 4 Q-86 7 -90 -10 Q-110 -14 -104 -31 Q-128 -39 -114 -51 Q-100 -64 -84 -61 Q-78 -85 -55 -71 Q-36 -85 -23 -62 Q-6 -65 -5 -41 Q-19 -23 0 0Z" fill="url(#sage)" stroke="#a27c38" stroke-width="1.3"/>
      <path d="M0 0 Q-37 -42 -111 -49 M-12 -12 Q-35 -31 -84 -12 M-16 -16 Q-27 -44 -55 -67 M-27 -24 L-60 -3 M-46 -34 L-80 -56 M-51 -34 L-96 -30 M-19 -20 L-25 -56" fill="none" stroke="#f8d898" stroke-width="1.15"/>
    </g>`
    const bud = (x,y,a,s) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})" stroke="#a56a39">
      <path fill="url(#rose)" d="M0 0 C-34 -12 -22 -45 -12 -41 Q-3 -52 6 -44 Q24 -43 21 -20 Q19 -6 0 0"/>
      <path fill="url(#sage)" d="M0 3 Q-25 -4 -21 -33 Q-8 -27 0 -7 Q-5 -19 7 -29 Q12 -18 7 -8 L21 -26 Q19 -3 0 3"/>
    </g>`

    const forms = {
      arch: {
        flowers:[[114,228,1.02,-24],[291,310,1.1,18],[236,113,.65,9],[116,350,.47,-29],[353,404,.64,16],[285,479,.48,-12],[214,511,.62,12]],
        stem:"M336 532 Q277 554 214 511 M194 341 Q150 371 116 350 M259 416 Q322 436 353 404 M308 509 Q293 500 285 479 M485 604 C364 586 307 510 259 416 C196 340 164 279 197 190 Q218 128 236 113 M184 272 Q178 238 114 228 M208 369 Q273 363 291 310 M192 204 Q206 167 140 134 M201 180 Q241 148 324 162 M292 473 Q335 441 382 426",
        leaves:[[306,497,0,1.3],[267,430,155,1],[202,330,-32,.85],[202,178,34,.68]],
        buds:[[140,134,-32,.86],[324,162,59,1],[382,426,55,.82]]
      },
      fork: {
        flowers:[[132,332,1.12,-17],[329,195,.91,23],[104,128,.68,-19],[298,396,.58,26],[86,438,.43,-26],[275,130,.4,12],[240,495,.72,17]],
        stem:"M131 515 Q186 540 240 495 M221 417 Q256 429 298 396 M172 469 Q130 468 86 438 M190 185 Q242 179 275 130 M-85 605 C54 579 146 515 203 437 C268 329 258 260 205 198 Q170 145 104 128 M203 437 Q207 366 132 332 M235 306 Q254 219 329 195 M211 208 Q235 137 190 70 M236 269 Q297 254 352 325 M183 491 Q125 465 66 482",
        leaves:[[160,518,165,1.25],[222,378,173,1],[223,243,9,.78],[214,154,161,.62]],
        buds:[[190,70,-10,.95],[352,325,118,.77],[66,482,-95,.74]]
      },
      low: {
        flowers:[[96,394,.72,-12],[274,322,.91,14],[364,180,.58,30]],
        stem:"M49 580 Q166 548 222 459 Q299 373 274 322 M155 522 Q124 496 96 394 M201 487 Q362 461 390 340 M222 459 Q188 270 364 180 M246 316 Q235 260 195 224",
        leaves:[[103,557,36,.87],[160,519,140,.9],[221,451,45,.8],[326,433,182,.75]],
        buds:[[390,340,19,.78],[195,224,-36,.9]]
      }
    }
    const form=forms[this.getAttribute("variant")]
    const flowers = form?.flowers ?? [[164,359,1,-9],[315,252,.79,14],[217,145,.55,-13]]
    this.shadowRoot.innerHTML = `<style>:host{display:block;width:100%}svg{display:block;width:100%;height:auto;overflow:visible}</style>
    <svg viewBox="0 0 440 605" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="sage" x2=".8" y2="1"><stop stop-color="#bdb379"/><stop offset="1" stop-color="#727543"/></linearGradient>
        <linearGradient id="rose" x2=".12" y2="1"><stop stop-color="#ffcebb"/><stop offset=".48" stop-color="#fc948a"/><stop offset=".83" stop-color="#db585b"/><stop offset="1" stop-color="#982740"/></linearGradient>
      </defs>
      <g fill="none" stroke-linecap="round">
        <path id="stem" d="${form?.stem ?? 'M205 597 Q260 467 252 369 T274 155 Q288 100 304 56 M244 464 Q236 410 164 359 M252 328 Q267 279 315 252 M267 188 Q249 169 217 145 M279 138 Q317 126 337 103 M291 93 L268 67 M260 223 L203 217 M250 385 Q300 334 342 345'}" stroke="#86723c" stroke-width="6"/>
        <use href="#stem" stroke="#e6bb6d" style="transform:translateX(-1px);opacity:.45"/>
      </g>
${form ? form.leaves.map(args=>leaf(...args)).join("")+form.buds.map(args=>bud(...args)).join("") : `      ${leaf(224,544,5,1.26)}${leaf(239,493,152,1.19)}${leaf(250,383,182,1.02)}${leaf(258,261,8,.75)}
      ${bud(304,56,17,.95)}${bud(268,67,-24,.72)}${bud(337,103,34,.81)}${bud(203,217,-49,.9)}${bud(342,345,52,.84)}`}
      ${flowers.map(([x,y,s,a])=>`<g class="flower" transform="translate(${x} ${y}) rotate(${a}) scale(${s})">
        <path d="M0 12 Q-32 -1 -30 -35 L-9 -17 L0 -41 L9 -17 L29 -34 Q28 -2 0 12" fill="url(#sage)" stroke="#9e703c"/>
        ${repeat(5,()=>`<g class="petal"><path fill="url(#rose)" stroke="#bb5848" stroke-width="1.05"/><g class="veins">${veins}</g></g>`)}
        <g class="center"><ellipse cy="-2" rx="14" ry="12" fill="#b14b32"/>${pollen}</g>
      </g>`).join('')}
    </svg>`
    this.flowers = [...this.shadowRoot.querySelectorAll('.flower')].map(group=>({
      center:group.querySelector('.center'),
      petals:[...group.querySelectorAll('.petal')]
    }))
  }

  connectedCallback() {
    this.render()
    this.value = undefined
    this.hero=this.closest('[data-bloom-hero]') || this.parentElement
    this.abort=new AbortController()
    const options={passive:true,signal:this.abort.signal}
    this.tabIndex = 0
    this.setAttribute('role','button')
    this.setAttribute('aria-label','Open or close hollyhock flowers')
    this.addEventListener('click', () => {
      const current = this.progress ?? 0
      const target = this.manual ? 1 - this.manual.to : Number(current < .5)
      this.manual = { from:current, to:target, start:performance.now() }
      this.schedule()
    }, options)
    this.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      event.preventDefault()
      if (!event.repeat) this.click()
    }, {signal:this.abort.signal})
    window.addEventListener('scroll', () => {
      this.manual = null
      this.schedule()
    }, options)
    window.addEventListener('resize',this.schedule,options)
    this.motion.addEventListener('change',this.schedule,options)
    this.progress = this.motion.matches ? 1 : 0
    const signal = this.abort.signal
    const pictures = this.hero.querySelectorAll('img')
    Promise.allSettled(Array.from(pictures, image => image.decode())).then(() => {
      if (!signal.aborted) {
        this.ready = true
        this.replay()
      }
    })
  }
  disconnectedCallback() {
    this.abort.abort()
    cancelAnimationFrame(this.frame)
    this.frame=0
  }
  schedule() {
    if(!this.frame) this.frame=requestAnimationFrame(this.update)
  }
  replay() {
    this.start=null
    this.schedule()
  }
  update(now) {
    this.frame=0
    if (!this.ready) return
    if (this.manual) {
      const {from,to,start} = this.manual
      const t = this.motion.matches ? 1 : Math.min(1,(now-start)/650)
      this.progress = from + (to-from)*t*t*(3-2*t)
      if (t<1) this.schedule()
      return
    }
    const bounds=this.hero.getBoundingClientRect()

    const range = Math.max(1, Math.min(bounds.height * .78, innerHeight * .42))
    const entering = (innerHeight - bounds.top) / range
    const leaving = 1 + bounds.top / range
    const reveal = Math.max(0, Math.min(1, entering, leaving))
    if (!reveal) this.start = null
    else if (this.start === null) this.start = now
    const elapsed = this.start === null ? 0 : Math.max(0, now-this.start-120)
    this.progress=this.motion.matches?1:Math.min(1,elapsed/2250)*reveal
    if(reveal>0 && elapsed<2250 && !this.motion.matches) this.schedule()
  }

  get progress(){return this.value}
  set progress(value) {
    const next = Math.max(0, Math.min(1, value))
    if (next === this.value) return
    this.value = next
    this.setAttribute('aria-pressed', String(this.value >= .5))
    this.flowers.forEach(({petals,center},index)=>{
      const phase=(this.value-index*.21/(this.flowers.length-1))/.79
      center.setAttribute('opacity',Math.min(1,Math.max(0,(phase-.48)*2.5)))
      petals.forEach((petal,i)=>{
        const t=Math.max(0,Math.min(1,(phase-i*.027)/.89))
        const p=t*t*(3-2*t)
        const angle=[0,-72,72,-144,144][i]*p
        const w=17+44*p
        const h=48+(47+i%2*4)*p
        petal.setAttribute('transform',`rotate(${angle})`)
        petal.firstElementChild.setAttribute('d',`M0 0
          C${-w*.45} ${-h*.21} ${-w*1.17} ${-h*.58} ${-w*.85} ${-h*.78}
          Q${-w*.94} ${-h*.92} ${-w*.43} ${-h*.95}
          Q${-w*.27} ${-h*1.06} 0 ${-h*.96}
          Q${w*.34} ${-h*1.04} ${w*.53} ${-h*.91}
          Q${w*1.02} ${-h*.85} ${w*.86} ${-h*.62}
          Q${w*.79} ${-h*.3} 0 0Z`)
        petal.lastElementChild.setAttribute('transform',`scale(${w/61} ${h/95})`)
      })
    })
    this.dispatchEvent(new Event('bloom'))
  }
}
customElements.define('hasti-hollyhock',HastiHollyhock)


