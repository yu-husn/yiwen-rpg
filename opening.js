(function(root){
  'use strict';
  const duration=12000;
  const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,Number(n)||0));
  const progress=(t,a,b)=>clamp((t-a)/(b-a));
  const ease=x=>x*x*(3-2*x);
  const mix=(a,b,t)=>a+(b-a)*t;
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let serial=0;
  function sample(ms,mobile=false,reduced=false){
    const t=clamp(ms,0,duration),fly=ease(progress(t,3500,6200)),arrival=ease(progress(t,8500,9900));
    const monster={x:mobile?275:485,y:mobile?60:40,w:470,h:523};
    const mouth={x:monster.x+510/1199*monster.w,y:monster.y+442/1330*monster.h};
    const home={x:mobile?195:255,y:mobile?435:395};
    const jaw=ease(progress(t,1900,3300))*(1-ease(progress(t,6250,6800)));
    const phase=t<1900?'library':t<3500?'mouth':t<6250?'swallow':t<8500?'portal':'arrival';
    const struggle=progress(t,2300,2800)*(1-progress(t,5800,6200));
    const hero={x:mix(home.x,mouth.x,fly)+(reduced?0:Math.sin(t*.028)*3*struggle),y:mix(home.y,mouth.y,fly)-Math.sin(fly*Math.PI)*60,scale:mix(1,.015,Math.pow(fly,1.6)),angle:-Math.sin(fly*Math.PI)*27+(reduced?0:Math.sin(t*.014)*9*struggle),opacity:t<6250?1:0};
    if(reduced){hero.x=home.x;hero.y=home.y;hero.scale=1;hero.angle=0;hero.opacity=t<5000?1:0;}
    return {t,phase,mobile,width:mobile?760:1000,height:mobile?650:620,monster,mouth,jaw,fear:progress(t,2100,2450),struggle:reduced?0:struggle,
      monsterOpacity:ease(progress(t,1100,1900)),hero,worldOpacity:ease(progress(t,7900,8500)),
      iris:progress(t,6800,7900),inkOpacity:1-ease(progress(t,8000,8750)),
      camera:reduced?1:1+(mobile?.04:.22)*ease(progress(t,2200,3500))*(1-ease(progress(t,7900,8500))),
      arrivedHero:{x:mobile?340:470,y:mix(-160,mobile?430:395,arrival),scale:.9,opacity:ease(progress(t,8500,8900))},
      wind:reduced?0:progress(t,3000,3800)*(1-progress(t,6100,6500)),complete:t>=duration};
  }
  function caption(frame,name){
    if(frame.phase==='library')return `放學後，${name}翻開了圖書館裡的《異聞錄》……`;
    if(frame.phase==='mouth')return '書上的饕餮活了過來，緩緩張開大口！';
    if(frame.phase==='swallow')return `${name}和《異聞錄》一起被吸進饕餮口中！`;
    if(frame.phase==='portal')return '四周一片墨色，書頁化成了通往另一個世界的門……';
    return '你來到了萬象國。完成十關，找回十張故事書頁，才能開啟返家的門。';
  }
  function svg(options,mobile,id){
    const f=sample(0,mobile),{width:w,height:h,monster:m}=f,hero=esc(options.hero),scared=esc(options.scaredHero||options.hero),beast=esc(options.taotie),world=esc(options.world);
    const shelves=[0,1,2].map(row=>`<g transform="translate(45 ${90+row*125})"><rect width="${w-90}" height="97" rx="3" fill="#b79b71"/>${Array.from({length:Math.floor((w-100)/31)},(_,i)=>`<rect x="${9+i*31}" y="${9+(i%3)*4}" width="${19+i%5}" height="${79-(i%3)*4}" rx="2" fill="${['#687b69','#997655','#baab83','#a1ab8f','#876b53'][i%5]}"/><path d="M${17+i*31} 24v48" stroke="#e5d9b6" opacity=".45"/>`).join('')}<path d="M0 100h${w-90}" stroke="#715b3e" stroke-width="10"/></g>`).join('');
    return `<svg class="opening-scene" viewBox="0 0 ${w} ${h}" role="img" aria-label="饕餮張嘴，把學生和書吸入口中，再轉場到萬象國的紙雕動畫" xmlns="http://www.w3.org/2000/svg"><defs>
      <linearGradient id="${id}-room" x2="0" y2="1"><stop stop-color="#e9dec0"/><stop offset="1" stop-color="#94896b"/></linearGradient>
      <radialGradient id="${id}-ink"><stop stop-color="#183e38"/><stop offset="1" stop-color="#071815"/></radialGradient>
      <radialGradient id="${id}-glow"><stop stop-color="#fff3be" stop-opacity=".9"/><stop offset="1" stop-color="#e5c36d" stop-opacity="0"/></radialGradient>
      <mask id="${id}-face" maskUnits="userSpaceOnUse" x="0" y="0" width="1199" height="1400"><rect width="1199" height="1400" fill="white"/><path d="M679 347Q728 333 775 349L785 416Q748 450 686 426Z" transform="translate(-215 48)" fill="black"/></mask>
      <clipPath id="${id}-jaw"><path d="M681 379Q724 404 776 376L785 416Q751 447 690 426Z" transform="translate(-215 48)"/></clipPath>
    </defs>
    <g data-opening-part="old-world"><rect width="${w}" height="${h}" fill="url(#${id}-room)"/>${shelves}<path d="M0 ${h-120}Q${w/2} ${h-155} ${w} ${h-120}V${h}H0Z" fill="#c9b991"/><path d="M0 ${h-119}H${w}" stroke="#eee2bf" stroke-width="5"/>
      <g data-opening-part="camera">
        <ellipse cx="${f.hero.x}" cy="${f.hero.y+154}" rx="83" ry="14" fill="#304539" opacity=".2"/>
        <g data-opening-part="beast" transform="translate(${m.x} ${m.y}) scale(${m.w/1199} ${m.h/1330})">
          <image href="${beast}" width="1199" height="1330" mask="url(#${id}-face)"/>
          <g data-opening-part="cavity" transform="translate(510 402) scale(1 .12)"><path d="M-46 0Q0-20 48 0Q62 47 30 70Q0 91-35 63Q-56 42-46 0Z" fill="#2b2020" stroke="#a97954" stroke-width="7"/><ellipse cy="43" rx="28" ry="28" fill="#101b1b"/><path d="M-25 62Q0 44 25 62" fill="none" stroke="#835849" stroke-width="9"/></g>
          <path d="M683 352Q722 337 772 351" transform="translate(-215 48)" fill="none" stroke="#bd8f6d" stroke-width="7"/>
          <g data-opening-part="fangs"><path d="M690 353L704 352L701 383Z M750 351L764 354L752 386Z" fill="#f7ebc4" stroke="#a48759" stroke-width="2"/><path d="M710 350v12m10-13v13m11-13v13m10-12v12" stroke="#f0dbb0" stroke-width="6"/></g>
          <g data-opening-part="jaw"><image href="${beast}" width="1199" height="1330" clip-path="url(#${id}-jaw)"/></g>
        </g>
        <g data-opening-part="wind" fill="none" stroke-linecap="round">${[0,1,2,3,4].map(i=>`<path d="M${f.hero.x-150} ${f.hero.y-80+i*43}Q${w/2} ${f.mouth.y+90-i*25} ${f.mouth.x-10} ${f.mouth.y+i*2}" stroke="${i%2?'#f7e5ad':'#eee9d1'}" stroke-width="${i%2?2:1}" stroke-dasharray="40 17 9 21"/>`).join('')}</g>
        <g data-opening-part="hero"><image data-opening-part="calm-hero" href="${hero}" x="-82" y="-153" width="164" height="306" preserveAspectRatio="xMidYMax meet"/><g data-opening-part="scared-hero"><image href="${scared}" x="-110" y="-165" width="220" height="330" preserveAspectRatio="xMidYMid meet"/><path d="M-95-113l-18-13m14 39-23-4m211-18 17-13" stroke="#f4e4aa" stroke-width="5" stroke-linecap="round"/><text x="-102" y="-145" fill="#fff0ba" stroke="#4c583d" stroke-width="1" font-size="35" font-weight="bold">！</text></g></g>
        <g data-opening-part="book"><ellipse rx="86" ry="75" fill="url(#${id}-glow)"/><path d="M-47-30Q-15-35 0-18Q15-35 47-30V30Q17 20 0 38Q-17 20-47 30Z" fill="#eee3bf" stroke="#a58a50" stroke-width="3"/><path d="M0-18v56M-36-15l24 3m-24 11 24 3m24-14 24-3M12 2l24-3" stroke="#967a4d" stroke-width="2"/></g>
      </g>
    </g>
    <g data-opening-part="new-world"><image href="${world}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/><rect width="${w}" height="${h}" fill="#e9dab2" opacity=".16"/><g data-opening-part="arrived-hero"><ellipse cy="157" rx="75" ry="11" fill="#243e30" opacity=".23"/><image href="${hero}" x="-82" y="-153" width="164" height="306" preserveAspectRatio="xMidYMax meet"/></g><g class="opening-world-title" transform="translate(${w/2} 92)"><path d="M-157 0h314" stroke="#e5c685"/><text text-anchor="middle" y="-17">萬 象 國</text><text class="opening-world-subtitle" text-anchor="middle" y="32">十個故事，通往返家的路</text></g></g>
    <circle data-opening-part="ink" cx="${f.mouth.x}" cy="${f.mouth.y}" r="0" fill="url(#${id}-ink)"/>
    </svg>`;
  }
  function mount(host,options={}){
    const id='opening-'+(++serial),controls=options.controls||host.parentElement,doc=host.ownerDocument||root.document;
    const reduced=!!options.reduced,initial=options.resume||{},name=options.name||'旅人';
    let elapsed=clamp(initial.elapsed,0,duration),paused=initial.paused??reduced,last=null,raf=null,destroyed=false,finished=false,phase='',mobile;
    const handlers=[],parts={};
    const toggle=controls?.querySelector('[data-opening-toggle]'),replay=controls?.querySelector('[data-opening-replay]'),seek=controls?.querySelector('[data-opening-seek]');
    const subtitle=controls?.querySelector('[data-opening-caption]'),counter=controls?.querySelector('[data-opening-time]');
    const listen=(el,type,fn)=>{if(!el)return;el.addEventListener(type,fn);handlers.push(()=>el.removeEventListener(type,fn));};
    const attr=(key,attribute,value)=>parts[key]?.setAttribute(attribute,String(value));
    function build(){mobile=host.clientWidth<600;host.innerHTML=svg(options,mobile,id);host.querySelectorAll('[data-opening-part]').forEach(e=>parts[e.getAttribute('data-opening-part')]=e);}
    function paint(){
      const f=sample(elapsed,mobile,reduced);host.dataset.openingPhase=f.phase;
      attr('camera','transform',`translate(${f.mouth.x} ${f.mouth.y}) scale(${f.camera}) translate(${-f.mouth.x} ${-f.mouth.y})`);
      attr('beast','opacity',f.monsterOpacity);attr('jaw','transform',`translate(0 ${-45+f.jaw*105})`);attr('cavity','transform',`translate(510 402) scale(1 ${.12+f.jaw*1.38})`);
      attr('fangs','transform',`translate(-215 ${48-f.jaw*5})`);
      attr('hero','transform',`translate(${f.hero.x} ${f.hero.y}) rotate(${f.hero.angle}) scale(${f.hero.scale}) skewX(${Math.sin(elapsed*.009)*8*f.struggle}) scale(${1+.12*f.struggle} ${1-.08*f.struggle})`);attr('hero','opacity',f.hero.opacity);
      attr('calm-hero','opacity',1-f.fear);attr('scared-hero','opacity',f.fear);
      const p=progress(elapsed,3500,6200),bookX=mix(f.mobile?233:350,f.mouth.x,ease(p)),bookY=mix(f.mobile?365:325,f.mouth.y,ease(p));
      attr('book','transform',`translate(${bookX} ${bookY}) rotate(${-10+35*p}) scale(${.62*(1-p)})`);attr('book','opacity',elapsed<6250?1:0);
      attr('wind','opacity',f.wind*.85);attr('wind','stroke-dashoffset',reduced?0:-elapsed*.065);
      attr('old-world','opacity',1-f.worldOpacity);attr('new-world','opacity',f.worldOpacity);
      attr('arrived-hero','transform',`translate(${f.arrivedHero.x} ${reduced?(f.mobile?430:395):f.arrivedHero.y}) scale(${f.arrivedHero.scale})`);attr('arrived-hero','opacity',f.arrivedHero.opacity);
      attr('ink','r',f.iris*Math.hypot(f.width,f.height));attr('ink','opacity',f.inkOpacity);
      if(phase!==f.phase){phase=f.phase;if(subtitle)subtitle.textContent=caption(f,name);}
      if(toggle){toggle.textContent=paused?'播放動畫':'暫停動畫';toggle.setAttribute('aria-pressed',String(!paused));}
      if(seek){seek.value=String(Math.round(elapsed));seek.setAttribute('aria-valuetext',caption(f,name));}
      if(counter)counter.textContent=`${Math.floor(elapsed/1000)} / ${duration/1000}秒${reduced?' · 簡化演出':''}`;
    }
    function finish(){if(destroyed||finished)return;finished=true;paused=true;elapsed=duration;paint();options.onComplete?.();}
    function frame(now){if(destroyed)return;if(last!==null&&!paused&&!doc?.hidden)elapsed=Math.min(duration,elapsed+Math.max(0,now-last));last=now;paint();if(elapsed>=duration&&!paused){finish();return;}raf=root.requestAnimationFrame(frame);}
    function pause(){paused=true;last=null;paint();}
    function play(){if(elapsed>=duration)elapsed=0;finished=false;paused=false;last=null;paint();}
    function replayFilm(){elapsed=0;phase='';play();}
    function seekTo(value){elapsed=clamp(value,0,duration);last=null;paint();}
    build();paint();
    listen(toggle,'click',()=>paused?play():pause());listen(replay,'click',replayFilm);listen(seek,'input',e=>{const value=e.target.value;pause();seekTo(value);});
    listen(doc,'visibilitychange',()=>{last=null;});
    listen(root,'resize',()=>{if(mobile!==(host.clientWidth<600)){build();paint();}});
    raf=root.requestAnimationFrame(frame);
    return {pause,play,replay:replayFilm,seek:seekTo,finish,snapshot:()=>({elapsed,paused}),destroy(){if(destroyed)return;destroyed=true;if(raf!==null)root.cancelAnimationFrame(raf);handlers.forEach(fn=>fn());},get phase(){return phase;}};
  }
  const api={duration,sample,caption,mount};root.GameOpening=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
