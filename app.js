(function(root){
  'use strict';
  const C=GAME_CONTENT, $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
  const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const STORAGE='yiwen-rpg-save-A10-30-v7', PREVIOUS_30_STORAGE='yiwen-rpg-save-A10-30-v6', PREVIOUS_PRINCIPLES_STORAGE='yiwen-rpg-save-A10-principles-v5', LEGACY_STORAGE='yiwen-rpg-save-v2', PREVIOUS_STORAGE='yiwen-rpg-save-A10-v3', PREVIOUS_PISA_STORAGE='yiwen-rpg-save-A10-pisa-v4', SETTINGS='yiwen-rpg-settings-v1';
  const readingMarkup=chapter=>(chapter.reading.underlined_phrases||[]).reduce((html,phrase)=>html.replace(esc(phrase),`<u style="text-decoration-style:double;text-underline-offset:3px">${esc(phrase)}</u>`),esc(chapter.reading.text));
  function sourceCard(chapter,label='本關試題來源（民國紀年）') {
    const note=chapter.scored===false?'序章閱讀，不計分。':`本關保留${chapter.original_question_count}道歷屆原題${chapter.pisa_new_question_count?`，另有${chapter.pisa_new_question_count}道PISA新編題`:''}。`;
    return `<div class="exam-source-card"><span>${esc(label)}</span><strong>${esc(GameRules.passageSource(chapter))}</strong><small>${esc(note)}</small></div>`;
  }
  let model=null, world=null, selectedGender=null, saveRaw=null, ready=false, specialActive=false, modals=[], modalCleanup=null, toastTimer, lastFocus=null, sound=false, big=false, gentle=false, audio=null, albumPlacement=null;
  const on=(selector,event,fn)=>{const el=$(selector);if(el)el.addEventListener(event,fn);};
  const button=(id,label,style='primary')=>`<button id="${id}" type="button" class="button ${style}">${label}</button>`;
  const tokenMarkup=(id,className='paper-token')=>root.GAME_MAP_ART?.tokens[id]?`<img class="${className}" src="${root.GAME_MAP_ART.tokens[id].data}" alt="${esc(C.chapters.find(c=>c.id===id)?.reward||'異聞信物')}">`:'<div class="entry-seal">入卷</div>';
  const portrait=key=>{const chapter=model?.chapter,creature=root.GAME_MAP_ART?.creatures[key],art=creature||(chapter&&WorldScenes[model.state.chapter]?.key===key?root.GAME_MAP_ART?.tokens[chapter.id]:null);return art?`<div class="portrait-card paper-portrait ${creature?'creature-portrait':''}"><img src="${art.data}" alt="${esc(creature?.label||chapter.reward)}"></div>`:`<div class="portrait-card">${GameArt.beast[key]||GameArt.student(model?.state.profile.gender||'female')}</div>`;};
  function text(s){return model.text(s).replace(/閱讀文印|文印/g,'閱讀題').replace(/異聞散頁|散頁/g,'故事書頁').replace(/墨光/g,'微光');}
  function questionText(q){return model.text(q.prompt,q.prompt.includes('夢蝶'));}
  function questionFigure(q){
    const art=root.GAME_QUESTION_ART?.[q.id];if(!art)return '';
    return `<figure class="question-figure"><button type="button" class="question-image-button" data-question-zoom="${esc(q.id)}" aria-label="放大${esc(art.title)}"><img src="${art.src}" width="${art.width}" height="${art.height}" alt="${esc(art.alt)}" decoding="async"><span class="question-image-zoom">點圖放大 ⤢</span></button><figcaption>${esc(art.caption)}</figcaption></figure>`;
  }
  function showQuestionImage(q){
    const art=root.GAME_QUESTION_ART?.[q.id];if(!art)return;
    modal({kind:'question-image',title:art.title,kicker:`${q.id} · 圖像觀察`,body:`<div class="question-image-large"><img src="${art.src}" width="${art.width}" height="${art.height}" alt="${esc(art.alt)}"></div><p class="note">${esc(art.note)}</p>`,footer:button('return-question-image','返回本題作答'),bind(){on('#return-question-image','click',pop);}});
  }
  function toast(message){clearTimeout(toastTimer);$('#toast').textContent=message;$('#toast').classList.add('visible');toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),3200);}
  function chime(ok=true){if(!sound)return;try{audio=audio||new (window.AudioContext||window.webkitAudioContext)();audio.resume();const now=audio.currentTime;[ok?523:245,ok?784:220].forEach((f,i)=>{const osc=audio.createOscillator(),gain=audio.createGain();osc.type='sine';osc.frequency.value=f;gain.gain.setValueAtTime(0,now+i*.1);gain.gain.linearRampToValueAtTime(.035,now+i*.1+.02);gain.gain.exponentialRampToValueAtTime(.001,now+i*.1+.24);osc.connect(gain).connect(audio.destination);osc.start(now+i*.1);osc.stop(now+i*.1+.25);});}catch(_){}}
  function persist(){if(!model)return;try{if(world?.player)model.state.position={x:world.player.x,y:world.player.y};localStorage.setItem(STORAGE,JSON.stringify(model.snapshot()));saveRaw=model.snapshot();}catch(_){toast('無法自動保存，請從暫停選單匯出存檔。');}}
  function download(name,data,type='application/json'){const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function exportSave(){if(!model&&saveRaw){download('異聞歸途_冒險存檔.json',JSON.stringify(saveRaw,null,2));return;}if(!model)return;persist();download('異聞歸途_冒險存檔.json',JSON.stringify(model.snapshot(),null,2));toast('存檔已匯出。');}
  function canMove(){return !!model&&ready&&!$('#play').hidden&&modals.length===0&&!specialActive;}
  function syncInput(){if(world?.scene){world.scene.input.keyboard.enabled=canMove();world.touch={x:0,y:0};world.scene.input.keyboard.resetKeys?.();world.scene.target=null;}}
  function modal(spec){if(!modals.length)lastFocus=document.activeElement;else modals[modals.length-1].scroll=$('.modal-body')?.scrollTop||0;modals.push(spec);renderModal();}
  function renderModal(){
    modalCleanup?.();modalCleanup=null;
    const host=$('#modal-root'),spec=modals.at(-1);if(!spec){host.hidden=true;host.innerHTML='';syncInput();if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true});return;}
    host.hidden=false;host.innerHTML=`<section class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" data-screen="${esc(spec.kind||'dialog')}"><header class="modal-head"><div><p class="eyebrow">${esc(typeof spec.kicker==='function'?spec.kicker():spec.kicker||'異聞錄 · 新編冒險')}</p><h2 id="modal-title">${esc(typeof spec.title==='function'?spec.title():spec.title)}</h2></div><button class="modal-close" id="close-modal" aria-label="關閉視窗">${GameArt.icon('close')}</button></header><div class="modal-body">${typeof spec.body==='function'?spec.body():spec.body}</div><footer class="modal-actions">${typeof spec.footer==='function'?spec.footer():spec.footer||button('dialog-close','返回總地圖','subtle')}</footer></section>`;
    on('#close-modal','click',pop);on('#dialog-close','click',pop);spec.bind?.();GameBattle.bind(host);syncInput();
    const initial=host.querySelector('[autofocus]')||host.querySelector('.modal-actions button')||host.querySelector('button');initial?.focus({preventScroll:true});$('.modal-body').scrollTop=spec.scroll||0;
  }
  function pop(){if(modals.at(-1)?.kind==='intro'&&!model.state.prologueComplete)model.startStory();if(modals.at(-1)?.kind==='correct'){if(model.ready){completeChapter();return;}modals=[];renderModal();toast('進度已保存 · 可從總地圖繼續本關對戰。');return;}modals.pop();renderModal();}
  function clearModals(){modals=[];renderModal();}
  function hud(){
    if(!model)return;const s=model.state,c=model.chapter;
    $('#hud-name').textContent=s.profile.name;$('#hud-level').textContent=`等級 LV.${model.level} · ${model.xp} XP（經驗值）`;$('#xp-fill').style.width=(model.xp>=1000?100:model.xp%100)+'%';
    $('#hud-chapter-index').textContent='萬象國 · 十重異境';
    $('#hud-chapter').textContent='已點亮 '+s.claimed.length+' / 10';$('#chapter-stamp').textContent=c.title;
    $('#hud-focus').textContent=`生命值 ${model.battleHP} / ${model.battleMaxHP}`;$('#hud-focus').setAttribute('aria-label',`生命值 ${model.battleHP} / ${model.battleMaxHP}`);
    $('#hud-progress').textContent=`已完成 ${model.completedCount}/30 題 · 故事書頁 ${s.claimed.length}/10 張`;$('#hud-score').textContent=`成績 ${model.grade} / 100 分`;
    $('#quest-label').textContent=model.claimed?'傳送門已開啟':model.ready?'故事書頁等待歸位':'本章任務';
    $('#quest-text').textContent=model.claimed?'走向右側書頁傳送門，前往下一則異聞':model.ready?'本關題目全部完成，可收回這張故事書頁與信物':`與${GameBattle.info(c).name}對戰，完成剩下的${c.q.filter(id=>!s.answered.includes(id)).length}題；文章會直接顯示`;
    $('#interact-label').textContent=s.claimed.length===10?'打開歸途之門':model.freeSelection&&model.claimed?'自由選擇下一關':model.ready?'收回信物，點亮異境':(Special3D.has(c.id)?'探索第':'挑戰第')+(s.chapter+1)+'關 · '+c.title;world?.sync(s,s.chapter);
  }
  function near(kind){const labels={npc:model?.claimed?'前往下一關':`與${model?GameBattle.info(model.chapter).name:'神怪'}對戰`,book:'打開異境圖鑑',shop:'逛旅途商店',portal:model?.claimed?'進入書頁傳送門':'查看封閉的傳送門'};$('#interact-label').textContent=kind?.startsWith('creature:')?'觀察'+root.GAME_MAP_ART.creatures[kind.slice(9)].label:labels[kind]||'尋找任務角色';}
  function enterChapterMap(){
    clearModals();if(!model.state.prologueComplete){if(model.completedCount===0&&model.state.claimed.length===0){hud();intro(true);return;}model.startStory();}
    if(!model.freeSelection&&model.claimed&&model.state.chapter<C.chapters.length-1){model.advance();return;}
    model.see();hud();$('#overworld')?.focus({preventScroll:true});
  }
  function selectChapter(id){
    if(!canMove())return;const c=C.chapters.find(c=>c.id===id);if(!c)return;
    if(model.state.claimed.includes(id)){
      modal({kind:'completed-realm',title:c.title+' · 已點亮',kicker:'完成的異境已恢復色彩',body:`<img class="completed-realm-picture" src="${root.GAME_MAP_ART.scenes[id].data}" alt="${esc(c.title)}紙雕場景"><div class="chapter-victory-summary">${tokenMarkup(id)}<div><strong>本關已完成 · ${model.chapterXP(id)} XP（經驗值）已取得</strong><p>${esc(c.reward)}已收進背包，可逐件放入收藏冊。</p></div></div>`,footer:button('realm-read','回顧文章','secondary')+button('realm-token','查看信物','secondary')+(Special3D.has(id)?button('realm-explore','重遊3D異境','secondary'):'')+button('dialog-close','返回總地圖'),bind(){on('#realm-read','click',()=>reader(c,true));on('#realm-token','click',()=>tokenDetail(id));on('#realm-explore','click',()=>openSpecial(id,false));}});return;
    }
    if(id!==model.chapter.id){if(model.freeSelection)model.selectChapter(id);else{toast('先完成目前的異境，這裡仍被墨霧籠罩。');return;}}
    clearModals();if(model.ready)completeChapter();else quiz(Special3D.has(model.chapter.id));
  }
  function completeChapter(){
    if(!model.ready)return;const c=model.chapter,bonus=model.claimed?0:model.claimBonus,before=model.level;
    if(world)world.recent=c.id;if(!model.claimed)model.claim();clearModals();
    if(!model.freeSelection&&model.state.chapter<C.chapters.length-1)model.advance();else enterChapterMap();
    world?.pulse();chime();toast(c.title+'已點亮 · 信物已收進背包'+(bonus?' · 通關＋'+bonus+' XP（經驗值）':'')+(model.level>before?' · 等級 LV.'+model.level:''));
  }
  function victoryNote(){return `<div class="chapter-victory-summary">${tokenMarkup(model.chapter.id)}<div><strong>這片異境即將亮起</strong><p>收回${esc(model.chapter.reward)}，取得通關${model.claimBonus} XP（經驗值），返回總地圖。</p></div></div>`;}
  function boot(person,saved){
    try{model=new GameRules.Adventure(C,person,saved);model.enableAttemptScoring();model.enableFreeSelection($('#access-code')?.value);}catch(e){toast(e.message);return;}
    $('#landing').hidden=true;$('#play').hidden=false;document.body.classList.add('overview-mode');$('#hud-avatar').innerHTML=GameArt.student(model.state.profile.gender,true);$('#hud-avatar').classList.toggle('painted',!!GameArt.playerTexture(model.state.profile.gender));
    model.on(e=>{if(e.type==='chapter'){world.draw(model.state.chapter,model.state.profile,model.state);hud();persist();enterChapterMap();}else if(e.type==='ending'){hud();persist();ending();}else{hud();persist();}});
    if(!world){ready=false;$('#loading-world').hidden=false;const World=root.GameOverworld?.Overworld||RpgWorld;world=new World(root.GameOverworld?'overworld':'world',{canMove,getModel:()=>model,selectChapter,onReady:w=>{world=w;ready=true;$('#loading-world').hidden=true;w.draw(model.state.chapter,model.state.profile,model.state);hud();persist();enterChapterMap();syncInput();},interact,onNear:near});}
    else{ready=true;world.draw(model.state.chapter,model.state.profile,model.state);hud();persist();enterChapterMap();}
    hud();syncInput();
  }
  function intro(first=true){
    model.see();const art=root.GAME_MATCHING_ART?.taotieHungry||root.GAME_MAP_ART?.creatures?.taotie,figure=art?'<img class="prologue-taotie" src="'+art.data+'" alt="紙雕饕餮，張口引領旅人進入萬象國">':'';
    const preface=text('週五放學，國二學生{name}在圖書館翻開一本《異聞錄》。書頁上的獸紋突然活了過來，饕餮張開大口，把{subject}連人帶書吞了下去！');
    const spec={kind:'intro',kicker:'序章 · 饕餮與異聞錄',title:'饕餮張口，落入萬象國',body:'<div class="opening-preface" id="opening-preface">'+figure+'<div><p>'+esc(preface)+'</p><p>這場意外，將把你帶往神秘的萬象國。完成十關，找回十張故事書頁，才能開啟返家的門。</p></div></div><div class="opening-film" id="opening-film" data-opening-only hidden></div><p class="opening-caption" data-opening-only data-opening-caption role="status" aria-live="polite" hidden>'+esc(model.state.profile.name)+'翻開《異聞錄》……</p><div class="opening-timeline" data-opening-only hidden><input type="range" min="0" max="12000" step="100" value="0" aria-label="開場動畫進度" data-opening-seek><output data-opening-time>0 / 12秒</output></div><details class="opening-story-details" data-opening-only hidden><summary>閱讀完整開場故事與任務</summary><p class="prologue-story">'+esc(text(C.opening))+'</p><p>完成十關，找回十張故事書頁，才能開啟返家的門。共30道閱讀題，滿分1000 XP（經驗值）；開場不計分。</p></details>',footer:button('opening-start','播放開場動畫')+'<button type="button" class="button secondary" data-opening-only data-opening-toggle hidden>暫停動畫</button><button type="button" class="button subtle" data-opening-only data-opening-replay hidden>重播動畫</button>'+button('prologue-read','認識饕餮','subtle')+button('enter-world','略過動畫，進入萬象國'),bind(){
      const enter=()=>{model.startStory();clearModals();enterChapterMap();};
      const host=$('#opening-film');let film;
      const start=()=>{
        spec.started=true;$('#opening-preface').hidden=true;$('#opening-start').hidden=true;$$('[data-opening-only]').forEach(e=>e.hidden=false);
        if(root.GameOpening&&host)film=root.GameOpening.mount(host,{name:model.state.profile.name,hero:root.GAME_CHARACTER_ASSETS?.[model.state.profile.gender]?.fullbody?.data,scaredHero:root.GAME_CHARACTER_ASSETS?.[model.state.profile.gender]?.scared?.data,taotie:art?.data,world:root.GAME_MAP_ART?.scenes?.C02?.data,controls:$('#modal-root'),resume:spec.openingState,reduced:gentle||!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches,onComplete:enter});
        if(film)modalCleanup=()=>{spec.openingState=film.snapshot();film.destroy();};
      };
      on('#opening-start','click',start);if(spec.started)start();
      on('#prologue-read','click',()=>{film?.pause();reader(C.prologue,true);});on('#enter-world','click',enter);on('#prologue-skip','click',enter);
      on('.opening-story-details','toggle',e=>{if(e.target.open)film?.pause();});
    }};modal(spec);
  }
  function interact(kind){
    if(!canMove())return;
    if(kind==='npc')npc();else if(kind==='book')atlas();else if(kind==='shop')battleShop();else if(kind==='portal')portal();else if(kind?.startsWith('creature:'))observeCreature(kind.slice(9));
  }
  function atlas(filter='current'){
    modal({kind:'atlas',title:'異境圖鑑',kicker:'圖鑑書台 · 在文字中認識萬象',body:()=>GameAtlas.markup(model,filter),footer:button('dialog-close','收起圖鑑，回到旅程','secondary'),bind(){
      $$('[data-atlas-filter]').forEach(b=>b.addEventListener('click',()=>{pop();atlas(b.dataset.atlasFilter);}));
      $$('[data-atlas-entry]:not(:disabled)').forEach(b=>b.addEventListener('click',()=>atlasDetail(b.dataset.atlasEntry)));
    }});
  }
  function atlasDetail(id){
    const e=C.atlas.entries.find(e=>e.id===id);if(!e||!model.atlasUnlocked(id))return;
    model.viewAtlas(id);const chapter=id==='taotie'?C.prologue:C.chapters.find(c=>c.id===e.chapter);
    modal({kind:'atlas-detail',title:e.name,kicker:'異境圖鑑 · 原文觀察',body:()=>GameAtlas.detail(model,e),footer:button('atlas-article','對照全文','secondary')+button('dialog-close','返回圖鑑'),bind(){on('#atlas-article','click',()=>reader(chapter,true));}});
  }
  function observeCreature(id){if(!model.claimed&&id===GameBattle.info(model.chapter).key){npc();return;}const a=root.GAME_MAP_ART.creatures[id];if(!a)return;modal({kind:'creature',title:a.label,kicker:'異境生靈 · 原文觀察',body:`<div class="creature-observation"><img src="${a.data}" alt="${esc(a.label)}"><p class="speech">${esc(a.description)}</p><p class="note">${esc(a.sourceNotes)}</p></div>`,footer:button('creature-read','對照本章書頁','secondary')+button('dialog-close','返回總地圖','subtle'),bind(){on('#creature-read','click',()=>reader());}});}
  function npc(){clearModals();if(model.state.claimed.length===10)portal();else if(model.claimed)enterChapterMap();else quiz(Special3D.has(model.chapter.id));}
  function lore(){model.flag('lore');const c=model.chapter;const tips=['圖鑑中的「虛構」與「文化」，是守書門的兩個關鍵。','先看外形有哪些動物特徵，再找「因此」前後的因果。','「麟如麟」與「麇身牛尾，鹿蹄馬背」，哪一句提供了你能理解的形象？','「其名曰」前面寫外形，後面寫名字；特殊功能則要看「食之」「佩之」等語句。','寶珠與危險同時出現。注意父親說的是「正好睡著」，以及「假使醒來」。','幘是頭巾，絳衣是紅衣。周南的反應，與怪鼠的結局要一起讀。','他說了什麼、做了什麼，兩者都要核對。「怒少解」表示怒氣稍微緩和。','先備好劍犬，再用蜜餅引蛇。準備物品的順序，與實際攻擊的順序要分清楚。','居民「不見己」與「避而不見」，意思不同。鬼王病因則由巫者親口說明。','化為大鳥的是王次仲本人。記下原文的事件，也留意哪些情節未曾出現。','董永說「以報厚德」，織女說「緣君至孝」。兩句話分別交代了兩個人的動機。'];modal({kind:'lore',title:'觀察弱點',body:`<p class="speech">${esc(tips[Number(c.id.slice(1))-1])}</p><p class="note">這段提示可隨時重看，不增加計分題。</p>`,footer:button('lore-read','回到書頁','secondary'),bind(){on('#lore-read','click',()=>{pop();reader();});}});}
  function reader(chapter=model.chapter,review=false){
    modal({kind:'reading',title:chapter.title+' · 異聞書頁',kicker:review?'原典書頁 · 閱讀回顧':'全文閱讀 · 對照原文',body:`<div class="reading-meta">${esc(chapter.source.exam)} 第${esc(chapter.source.question_numbers)}題<br>${esc(chapter.source.literary_source)}</div><div class="reading-text">${readingMarkup(chapter)}</div><p class="note">${esc(chapter.reading.mode)}</p>`,footer:button('finish-reading',review?'收起書頁':'收起全文'),bind(){on('#finish-reading','click',()=>{if(!review)model.read();pop();});}});
  }
  function quiz(use3d=false){
    if(use3d&&Special3D.has(model.chapter.id)){openSpecial(model.chapter.id,false);return;}
    if(!model.pending){reward();return;}
    model.see();
    if(model.battleHP<=0){modal({kind:'battle-rest',title:'生命值不足，先補給',kicker:'已完成的題目與積分會保留',body:()=>GameBattle.stage(model)+`<p class="speech">${model.battleHP>0?'生命值已恢復，可以再次出招。':'生命值歸零了。請從背包使用回神露；若尚未持有，可前往旅途商店購買。'}</p>`,footer:()=>button('rest-bag','背包 · 使用回神露','secondary')+button('rest-shop','旅途商店','secondary')+(model.battleHP>0?button('rest-continue','繼續對戰'):'')+button('dialog-close','返回總地圖','subtle'),bind(){on('#rest-bag','click',inventory);on('#rest-shop','click',()=>{clearModals();battleShop();});on('#rest-continue','click',()=>{clearModals();quiz();});}});return;}
    const q=model.pending;
    const choices=`<div class="answers">${q.options.map(o=>`<button type="button" class="answer-option" data-answer="${o.id}"><span class="answer-letter">${o.id}</span><span>${esc(o.text)}</span></button>`).join('')}</div>`;
    const figure=q.matching?'':questionFigure(q),answers=q.matching?root.GameMatching.markup(q):figure?`<div class="question-visual-layout">${figure}<div class="question-visual-choices">${choices}</div></div>`:choices;
    modal({kind:'quiz',title:GameBattle.info(model.chapter).title,kicker:`${q.id} · 第${model.chapter.q.indexOf(q.id)+1}/${model.chapter.q.length}回合 · 本題第${(model.state.attempts[q.id]||0)+1}次作答`,body:()=>`${GameBattle.stage(model)}<div class="battle-reading-layout">${GameRules.battlePassage(model.chapter)}<section class="battle-question" aria-label="本回合考題"><p class="question-source"><strong>${esc(GameRules.questionSource(q,model.chapter))}</strong></p><p class="question-text">${GameRules.questionMarkup(q,questionText(q))}</p>${q.presentation_note?`<p class="note">${esc(q.presentation_note)}</p>`:''}${answers}</section></div><p class="battle-footer-note">每題首次答對＋20 XP、第二次＋10 XP、第三次起0 XP；答對仍造成20點傷害並得3墨幣。最後一題答對即擊倒對手。答錯受到12點傷害，使用護心盾後可減半；已完成題目會保留。${q.matching?'請點選圖片完成配對。':'按1～4選擇。'}</p>`,footer:button('question-read','放大文章','secondary')+button('question-bag','背包 · 道具／信物','secondary')+(Special3D.has(model.chapter.id)?button('question-3d','切換3D對戰','secondary'):'')+button('question-hint','查看提示','subtle')+button('question-return','返回總地圖','subtle'),bind(){if(q.matching)root.GameMatching.bind($('#modal-root'),q,{draft:model.matchingDraft(q.id),onChange:pairs=>model.saveMatchingDraft(q.id,pairs),onSubmit:pairs=>submit(q,pairs)});on('#question-bag','click',inventory);on('#question-read','click',()=>reader());on('#question-3d','click',()=>openSpecial(model.chapter.id,false));on('#question-return','click',clearModals);on('#question-hint','click',()=>modal({kind:'battle-hint',title:'觀察弱點',body:`<p class="speech">${esc(q.hint)}</p><p class="note">提示不扣分。回到選文，找出支持判斷的文字。</p>`,footer:button('dialog-close','回到對戰')}));on('[data-question-zoom]','click',()=>showQuestionImage(q));$$('[data-answer]').forEach(b=>b.addEventListener('click',()=>submit(q,b.dataset.answer)));}});
  }
  function submit(q,choice){
    if(modals.at(-1)?.kind!=='quiz')return;
    let result;try{result=q.matching?model.answerMatching(q.id,choice):model.answer(q.id,choice);}catch(e){toast(e.message);return;}
    if(result.repeated)return;
    chime(result.correct);if(result.correct)world.pulse();
    let animateResult=true;
    modal({kind:result.correct?'correct':'incorrect',title:result.correct?(model.ready?'全部完成，試煉突破':'出招命中'):'受到反擊',kicker:result.correct?`${q.id} · ＋${result.points} XP（經驗值） · 墨幣＋${result.coins}${result.levelUp?' · 升級至 LV.'+model.level:''}`:`${q.id} · 已保留首答紀錄`,body:()=>GameBattle.stage(model,animateResult?result:undefined)+(result.correct?`<p class="battle-outcome">出招命中，造成${result.damage}點傷害${model.ready?'，全部閱讀題已完成，擊退對手！':'。'}</p><p class="result-mark">${q.matching?'正確配對：身—麇、尾—牛、蹄—鹿、背—馬':'答案 '+q.answer+' · '+esc(q.options.find(o=>o.id===q.answer).text)}</p><p>${esc(q.explanation)}</p><div class="evidence">${esc(q.evidence)}</div>${model.ready?victoryNote():''}`:`<p class="battle-outcome hurt">${result.guarded?`護心盾抵擋${result.damagePrevented}點傷害，防護已解除，`:''}受到${result.damage}點反擊${result.revived?'，舊版護身符已回復50生命值。':`，剩餘${model.battleHP} 生命值。`}</p>${GameBattle.clueMarkup(model.chapter,q)}<p class="note">需要回血時，請從背包使用回神露。第二次答對得10 XP，第三次起0 XP；仍須答對才能繼續，已完成題目不重複給分。</p>`),footer:()=>button('result-bag','背包 · 道具／信物','secondary')+(result.correct?button('result-next',model.ready?'領取信物，返回總地圖':'下一回合'):button('retry-read','重讀原文','secondary')+button('result-shop','旅途商店','secondary')+(model.battleHP>0?button('retry-question','再次出招'):'')),bind(){on('#result-bag','click',()=>{animateResult=false;inventory();});on('#result-next','click',()=>{clearModals();if(model.ready)completeChapter();else quiz();});on('#retry-read','click',()=>{animateResult=false;reader();});on('#result-shop','click',()=>{clearModals();battleShop();});on('#retry-question','click',()=>{clearModals();quiz();});}});
  }
  function reward(){
    if(model.claimed){enterChapterMap();return;}const c=model.chapter;
    modal({kind:'reward',title:'點亮一片異境',kicker:c.title+' · 本關閱讀題全部完成',body:`<div class="reward-showcase">${tokenMarkup(c.id)}<p class="speech">${esc(text(c.outro))}</p></div><div class="reward-grid"><span class="reward-tile">故事書頁 × 1</span><span class="reward-tile">通關＋${model.claimBonus} XP（經驗值）</span><span class="reward-tile">${esc(c.reward)}</span></div><p class="note">信物收進背包，回復20生命值；總地圖中的這片異境將恢復色彩。</p>`,footer:button('claim-reward','領取信物，返回總地圖'),bind(){on('#claim-reward','click',completeChapter);}});
  }
  function battleShop(){
    modal({kind:'battle-shop',title:'書中驛站 · 旅途商店',kicker:`${model.state.profile.name} · 等級 LV.${model.level} · ${model.xp}/1000 XP（經驗值）`,
      body:`${GameShop.stallMarkup()}<p class="battle-shop-stats">生命值 ${model.battleHP}/${model.battleMaxHP} · 墨幣 ${model.state.coins}${model.battleGuard?' · 護心盾防護中':''}</p><p class="note">購買後放入背包，每種最多${model.battleItemLimit}個。對戰時可打開背包，選擇使用時機。</p>${GameShop.markup(model)}<p class="note">每題答對造成20點傷害，最後一題答對即擊倒對手、收回信物。每升1級生命值上限＋5；佩戴信物再＋5。商品不影響1000 XP（經驗值）積分。</p>${model.state.flags.combatPowerRefunded?'<p class="note">舊版增傷商品已取消，購買費15墨幣已退回。</p>':''}`,
      footer:button('shop-return','返回總地圖','secondary'),
      bind(){$$('[data-battle-buy]').forEach(b=>b.addEventListener('click',()=>{if(model.buyBattle(b.dataset.battleBuy)){chime();pop();battleShop();toast(GameShop.items.find(item=>item.id===b.dataset.battleBuy).name+' ×1 已放入背包');}}));on('#shop-return','click',clearModals);on('#shop-gate','click',()=>{clearModals();world.approach('portal');});}
    });
  }
  function portal(){
    if(model.state.claimed.length===C.chapters.length){clearModals();if(model.state.finished)ending();else model.advance();return;}
    enterChapterMap();
  }
  function albumMarkup(){
    const positions=[[14,22],[13,35.5],[12,49],[11.3,62],[10.6,76.2],[86,22],[87,35.5],[88,49],[89,62.3],[90,76.3]];
    return `<div class="interactive-album ${model.placedTokens.length===10?'album-complete':''}"><img class="album-base" src="${root.GAME_MAP_ART.book.initial.data}" alt="立體紙雕收藏冊異聞錄，左右各有五個信物位置"><div class="album-slots">${C.chapters.map((c,i)=>{const owned=model.rewardIds.includes(c.id),placed=model.placedTokens.includes(c.id),[x,y]=positions[i];return `<button type="button" class="album-slot ${placed?'filled':owned?'available':'empty'} ${albumPlacement===c.id?'just-placed':''}" style="--slot-x:${x}%;--slot-y:${y}%;--slot-tilt:${i<5?5:-5}deg" ${placed?`data-token-view="${c.id}"`:owned?`data-place-token="${c.id}"`:'disabled'} aria-label="${esc(placed?'查看已入冊信物：'+c.reward:owned?'將'+c.reward+'放入收藏冊':'第'+c.order+'關信物尚未取得')}" title="${esc(placed?c.reward:owned?'點選放入：'+c.reward:'第'+c.order+'關尚未取得')}">${placed?tokenMarkup(c.id):owned?'<span>＋ 放入</span>':''}</button>`;}).join('')}</div>${model.placedTokens.length===10?'<span class="album-complete-label">十件信物 · 全數歸位</span>':''}</div>`;
  }
  function placeInBook(id){if(model.placeToken(id)){albumPlacement=id;chime();renderModal();toast('信物已放入收藏冊 · 點選書中的信物可查看');}}
  function collectionCard(c){
    const owned=model.rewardIds.includes(c.id),placed=model.placedTokens.includes(c.id),eq=model.state.equipped===c.id;
    if(!owned)return `<article class="item-card collection-locked"><div class="unknown-token" aria-hidden="true">？</div><h3>第${c.order}關 · 等待取得</h3><p>完成故事與閱讀題，收回這一件信物。</p></article>`;
    return `<article class="item-card ${eq?'equipped':''}"><span class="collection-state">${placed?'已放入收藏冊':'已取得 · 等待入冊'}</span><button type="button" class="token-view" data-token-view="${c.id}" aria-label="查看${esc(c.reward)}的信物大圖">${tokenMarkup(c.id)}<h3>${esc(c.reward)}</h3></button><p>來自：${esc(c.title)}</p>${placed?`<button class="button subtle" data-token-view="${c.id}">查看信物</button>`:`<button class="button secondary" data-place-token="${c.id}">放入收藏冊</button>`}<button class="button subtle" data-equip="${c.id}">${eq?'卸下信物':'佩戴信物'}</button></article>`;
  }
  function bindCollection(){
    $$('[data-token-view]').forEach(b=>b.addEventListener('click',()=>tokenDetail(b.dataset.tokenView)));
    $$('[data-place-token]').forEach(b=>b.addEventListener('click',()=>placeInBook(b.dataset.placeToken)));
    $$('[data-equip]').forEach(b=>b.addEventListener('click',()=>{model.equip(b.dataset.equip);renderModal();}));
  }
  function tokenDetail(id){
    if(!model.rewardIds.includes(id))return;
    const c=id==='P00'?C.prologue:C.chapters.find(c=>c.id===id);if(!c)return;
    modal({kind:'token-detail',title:c.reward,kicker:()=>id==='P00'?'序章收藏':model.placedTokens.includes(id)?'已入冊的紙雕信物':'背包信物 · 尚未入冊',body:()=>`<div class="token-detail-art">${tokenMarkup(id)}</div><p class="speech">來自：${esc(c.title)}</p><p class="note">${id==='C04'?'迷穀「佩之不迷」的功能出自選文。信物佩戴增加生命值上限為遊戲設定。':'這是旅途紀念物；佩戴可增加5點生命值上限，效果為遊戲設定。'}</p>`,footer:()=>button('token-back','返回上一頁','secondary')+(id!=='P00'&&!model.placedTokens.includes(id)?button('token-place','放入收藏冊'):'')+button('token-equip',model.state.equipped===id?'卸下信物':'佩戴信物'),bind(){on('#token-back','click',pop);on('#token-place','click',()=>placeInBook(id));on('#token-equip','click',()=>{model.equip(id);renderModal();});}});
  }
  function showItemUse(result){
    const inBattle=modals.slice(0,-1).some(spec=>['quiz','correct','incorrect','battle-rest'].includes(spec.kind));
    modal({kind:'item-use',title:result.item==='heal'?'回神露 · 生命回復':'護心盾 · 防護展開',kicker:'旅途道具 · 已使用一件',
      body:()=>GameBattle.stage(model,undefined,result)+`<p class="speech">${esc(GameShop.useMessage(result))}</p><p class="note">生命值 ${result.heroHP} / ${result.heroMaxHP} · 背包剩餘 ${result.remaining} ${result.item==='heal'?'瓶':'面'}。${result.item==='guard'?'防護會保留到下一次反擊。':''}</p>`,
      footer:button('item-resume',inBattle?'回到對戰':'繼續旅程')+button('item-backpack','返回背包','secondary'),
      bind(){on('#item-backpack','click',pop);on('#item-resume','click',()=>{modals.splice(-2,2);renderModal();});}
    });
  }
  function bindBattleItems(){
    $$('[data-battle-use]').forEach(b=>b.addEventListener('click',()=>{
      const result=model.useBattleItem(b.dataset.battleUse);if(!result)return;
      chime();showItemUse(result);
    }));
  }
  function inventory(){
    modal({kind:'inventory',title:'背包 · 旅途道具與《異聞錄》',kicker:()=>`取得 ${model.rewardIds.filter(id=>id!=='P00').length}/10 · 入冊 ${model.placedTokens.length}/10 · 墨幣 ${model.state.coins}`,body:()=>`${GameShop.inventoryMarkup(model)}<p class="collection-instruction">取得信物後，點選「放入收藏冊」或書中的「＋ 放入」。入冊後可點選信物查看大圖。</p>${albumMarkup()}${model.rewardIds.includes('P00')?`<button type="button" class="button subtle entry-bookmark" data-token-view="P00">${tokenMarkup('P00')}序章書籤：${esc(C.prologue.reward)}</button>`:''}<h3 class="collection-section-title">背包信物 · ${model.rewardIds.filter(id=>id!=='P00'&&!model.placedTokens.includes(id)).length} 件等待入冊</h3><div class="inventory-grid collection-grid">${C.chapters.map(collectionCard).join('')}</div>`,footer:button('inventory-back','收起背包，繼續旅程','secondary')+button('open-battle-shop','前往旅途商店'),bind(){on('#inventory-back','click',pop);on('#open-battle-shop','click',battleShop);bindBattleItems();bindCollection();albumPlacement=null;}});
  }
  function journal(){modal({kind:'journal',title:'異聞紀錄',kicker:'十張故事書頁 · 每則異聞都是一段歸途',body:()=>`<p class="note">序章：饕餮守書門 · 不計分 ${button('journal-prologue','序章書頁','subtle')}</p><ol class="journal-list">${C.chapters.map((c,i)=>{const carried=model.state.legacyRewards.includes(c.id),status=model.state.claimed.includes(c.id)?'已歸位':i===model.state.chapter?'正在探索':carried?'舊版已到訪，待補新題':'尚未抵達';return `<li class="journal-row ${i>model.state.chapter&&!carried?'locked':''}"><span class="order">${String(i+1).padStart(2,'0')}</span><div><strong>${esc(c.title)}</strong><small>${status} · ${c.q.filter(id=>model.completedIds.includes(id)).length}/${c.q.length}道閱讀題</small></div>${i<=model.state.chapter||carried?`<button class="button subtle" data-journal-read="${c.id}">書頁</button>`:'<span class="note">待解鎖</span>'}</li>`;}).join('')}</ol>`,footer:button('open-report','查看學習紀錄','secondary')+button('dialog-close','返回總地圖','subtle'),bind(){on('#journal-prologue','click',()=>reader(C.prologue,true));$$('[data-journal-read]').forEach(b=>b.addEventListener('click',()=>reader(C.chapters.find(c=>c.id===b.dataset.journalRead),true)));on('#open-report','click',report);}});}
  function report(){modal({kind:'report',title:'旅途中的閱讀足跡',kicker:`成績 ${model.grade}/100分 · 經驗值 ${model.xp}/1000 XP · 等級 LV.${model.level} · 已完成 ${model.completedCount}/30`,body:`<div class="score-rule"><b>成績＝總經驗值÷10，滿分100分。</b>每題首次答對20 XP（2分）、第二次10 XP（1分）、第三次起0 XP；答對後仍可通關。閱讀題最多60分，十關通關獎勵共40分。舊版存檔依可還原的作答次數重新計分。</div>${model.state.migration?'<p class="note">舊版共同題目的首答與完成紀錄已沿用，並依作答次數重算得分；未保存完整麒麟配對的舊紀錄須重新配對，其餘作答保留。</p>':''}${C.questions.map(q=>{const first=model.state.firstAttempts[q.id],done=model.completedIds.includes(q.id);return `<details class="report-row"><summary>${q.id} · ${esc(q.skill)}<span class="report-status ${first&&!first.correct?'wrong':''}">${!first?'尚未作答':first.correct?`${model.questionXP(q.id)} XP（經驗值） · 首答正確`:`${done?`${model.questionXP(q.id)} XP（經驗值） · 已補答`:'待修正 · 尚未得分'}`}</span></summary><p>${GameRules.questionMarkup(q,questionText(q))}</p><p class="note">${esc(GameRules.questionSource(q,C.chapters.find(c=>c.id===q.chapter_id)))} · 作答${model.state.attempts[q.id]||0}次</p>${done?`<p>答案 ${q.answer}：${esc(q.options.find(o=>o.id===q.answer).text)}</p><p>${esc(q.explanation)}</p><div class="evidence">${esc(q.evidence)}</div>`:'<p class="note">答對題目後，這裡會留下答案與原文依據。</p>'}</details>`;}).join('')}`,footer:button('export-report','匯出學習紀錄','secondary')+button('dialog-close','收起紀錄','subtle'),bind(){on('#export-report','click',()=>{const result={game:C.title,edition:C.runtime.edition,question_bank_version:C.runtime.question_bank_version,player:model.state.profile,completed:model.completedCount,total_questions:C.questions.length,score:model.grade,max_score:100,scoring:'attempts_20_10_0_plus_chapter_bonus_divide_10',xp:model.xp,level:model.level,chapter_bonuses:C.chapters.filter(c=>model.state.claimed.includes(c.id)).map(c=>({chapter_id:c.id,xp:100-c.q.length*20,points:(100-c.q.length*20)/10})),first_correct:model.firstCorrect,attempted:model.attempted,records:C.questions.map(q=>({id:q.id,chapter_id:q.chapter_id,skill:q.skill,pisa_process:q.pisa?.process,origin_kind:q.origin.kind,original_question_number:q.origin.original_question_number,first:model.state.firstAttempts[q.id]||null,points:model.questionXP(q.id)/10,attempts:model.state.attempts[q.id]||0,completed:model.completedIds.includes(q.id),source:q.origin.source_url}))};download('異聞歸途_方案A_學習紀錄.json',JSON.stringify(result,null,2));});}});}
  function openSpecial(id,preview=false){
    const chapter=C.chapters.find(c=>c.id===id);if(!chapter||!Special3D.has(id))return;
    let person;try{person=preview?GameRules.profile({name:$('#player-name').value,gender:selectedGender}):model.state.profile;}catch(e){toast(e.message);$('#player-name').focus();return;}
    clearModals();specialActive=true;syncInput();if(world?.scene){world.scene.scene.pause();world.game.loop.sleep();}
    const trial={done:new Set(),attempts:{}};
    const opened=Special3D.open({chapter,profile:person,questions:chapter.q.map(qid=>C.questions.find(q=>q.id===qid)),preview,completed:preview?[]:model.state.answered.filter(qid=>chapter.q.includes(qid)),read:!preview&&model.state.read.includes(id),getScore:()=>preview?null:model.score,
      text:(s,pronouns)=>preview?s.replaceAll('夢蝶',person.name).replaceAll('{name}',person.name).replaceAll('{subject}',person.gender==='male'?'他':'她').replace(pronouns&&person.gender==='male'?/她/g:/$^/g,'他'):model.text(s,pronouns),
      explorationState:preview?null:model.state.flags.exploration3d?.[id],onExploreState:pose=>{if(!preview){const safe=root.GameExplore3D.pose(pose);if(safe){model.state.flags.exploration3d={...(model.state.flags.exploration3d||{}),[id]:safe};persist();}}},
      getTokens:()=>preview?[]:model.rewardIds.map(tokenId=>({id:tokenId,name:tokenId==='P00'?C.prologue.reward:C.chapters.find(c=>c.id===tokenId)?.reward,art:tokenMarkup(tokenId),equipped:model.state.equipped===tokenId})),onEquipToken:tokenId=>{if(!preview)model.equip(tokenId);},
      onRead:()=>{if(!preview&&model.chapter.id===id)model.read();},battleView:preview?undefined:(result,itemUse)=>GameBattle.stage(model,result,itemUse),getBattleHP:()=>preview?100:model.battleHP,
      itemView:preview?undefined:()=>GameShop.inventoryMarkup(model),onUseItem:kind=>{if(preview)return false;const result=model.useBattleItem(kind);if(result)chime();return result;},
      onAnswer:(qid,choice)=>{if(!preview){const result=model.answer(qid,choice);chime(result.correct);return result;}if(trial.done.has(qid))return{repeated:true};const q=C.questions.find(q=>q.id===qid),correct=q.answer===choice;trial.attempts[qid]=(trial.attempts[qid]||0)+1;if(correct)trial.done.add(qid);return{correct,points:correct&&trial.attempts[qid]===1?q.points:0};},
      onClose:({failed})=>{specialActive=false;if(world?.scene){world.scene.scene.resume();world.game.loop.wake();}syncInput();if(!preview){persist();if(failed){toast('已保留進度，返回文章與考題繼續對戰。');quiz(false);}else if(model.chapter.id===id&&model.ready&&!model.claimed)completeChapter();else{enterChapterMap();toast('已返回總地圖，對戰進度已保存。');}}else $('#preview-3d').focus();}
    });
    if(!opened){specialActive=false;if(world?.scene){world.scene.scene.resume();world.game.loop.wake();}syncInput();toast('此裝置未能啟動3D，仍可用原文閱讀模式完成冒險。');if(!preview)quiz(false);}
  }
  function previewMenu(){try{GameRules.profile({name:$('#player-name').value,gender:selectedGender});}catch(e){toast(e.message);$('#player-name').focus();return;}modal({kind:'preview3d',title:'先走進一段異聞',kicker:'2D主地圖＋重點3D關卡',body:'<p class="speech">以你設定的角色試玩。此處使用獨立進度，正式旅程與存檔會保留。</p><p class="note">主線中進入招搖山、庸嶺或鬼國時，會直接展開3D探索；碰觸神怪後開啟閱讀對戰，作答成果同步保存。</p>',footer:Object.entries(Special3D.definitions).map(([key,cfg])=>button('preview-'+key,esc(cfg.name)+'<small class="preview-source">'+esc(GameRules.passageSource(C.chapters.find(ch=>ch.id===key)))+'</small>',key==='C08'?'primary':'secondary')).join(''),bind(){Object.keys(Special3D.definitions).forEach(id=>on('#preview-'+id,'click',()=>openSpecial(id,true)));}});}
  function pause(){
    if(!model)return;
    modal({kind:'pause',title:'在書頁間歇一會',kicker:()=>`${model.state.profile.name} · ${model.state.profile.gender==='male'?'男生':'女生'} · 等級 LV.${model.level}`,body:()=>`<div class="menu-grid">${button('pause-save','保存旅程','secondary')}${button('export-save','匯出存檔','secondary')}${button('import-save','匯入存檔','subtle')}${button('pause-report','閱讀足跡','subtle')}${button('pause-prologue','重看饕餮引導','subtle')}</div><div class="section-line"><div class="setting-row"><span>閱讀字級</span>${button('toggle-text',big?'特大字':'大字','subtle')}</div><div class="setting-row"><span>戰鬥動態</span>${button('toggle-battle-motion',gentle?'簡化演出':'完整演出','subtle')}</div><div class="setting-row"><span>提示音效</span>${button('toggle-sound',sound?'已開啟':'靜音','subtle')}</div></div><p class="note">點選總地圖的金色地點。招搖山、庸嶺與鬼國會先進入3D探索，碰觸神怪後對戰；其他關卡直接對戰。未完成區域保持暗色，通關收回信物後亮起。J圖鑑、B背包、M紀錄，E挑戰目前關卡，Esc暫停。</p>`,footer:button('back-title','返回封面','subtle')+button('dialog-close','繼續旅程'),bind(){on('#pause-save','click',()=>{persist();toast('旅程已保存。');});on('#export-save','click',exportSave);on('#import-save','click',()=>$('#import-file').click());on('#pause-report','click',report);on('#pause-prologue','click',()=>intro(true));on('#toggle-text','click',()=>{big=!big;document.body.classList.toggle('big-text',big);storeSettings();renderModal();});on('#toggle-battle-motion','click',()=>{gentle=!gentle;document.body.classList.toggle('gentle-battle',gentle);storeSettings();renderModal();});on('#toggle-sound','click',()=>{sound=!sound;storeSettings();chime();renderModal();});on('#back-title','click',()=>{persist();clearModals();$('#play').hidden=true;$('#landing').hidden=false;updateContinue();syncInput();$('#continue-game').focus();});}});
  }
  function storeSettings(){try{localStorage.setItem(SETTINGS,JSON.stringify({sound,big,gentle}));}catch(_){}}
  function ending(){modal({kind:'ending',title:'歸途，已在眼前',kicker:'方案A · 異聞記錄者',body:`<div class="ending-title">${esc(model.state.profile.name)}，歡迎回家。</div><p class="speech">${esc(text(C.ending))}</p><div class="ending-score"><div><strong>10 / 10</strong><span>故事書頁</span></div><div><strong>30 / 30</strong><span>閱讀題</span></div><div><strong>${model.grade} / 100</strong><span>最終成績</span></div></div><p class="note">已取得 ${model.xp} XP（經驗值），達到等級 LV.${model.level}。每關最高100 XP（經驗值），十關最高1000 XP（經驗值）。首答答對 ${model.firstCorrect}/30題，作答紀錄已保留。饕餮序章不計分。</p>`,footer:button('ending-album','打開收藏冊','secondary')+button('ending-report','查看閱讀足跡','secondary')+button('ending-cert','下載通關證書')+button('ending-export','匯出冒險存檔','subtle'),bind(){on('#ending-album','click',inventory);on('#ending-report','click',report);on('#ending-cert','click',certificate);on('#ending-export','click',exportSave);}});}
  async function certificate(){
  const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=800;const ctx=canvas.getContext('2d');ctx.fillStyle='#f3eddc';ctx.fillRect(0,0,1200,800);ctx.strokeStyle='#af955c';ctx.lineWidth=2;ctx.strokeRect(28,28,1144,744);ctx.strokeRect(39,39,1122,722);ctx.fillStyle='#274c3e';ctx.font='24px Microsoft JhengHei';ctx.fillText('異聞歸途 · 方案A',80,105);ctx.font='54px PMingLiU,serif';ctx.fillText('異聞記錄者',76,190);ctx.fillStyle='#a45845';ctx.font='22px Microsoft JhengHei';ctx.fillText('十張故事書頁，三十道閱讀題',80,238);ctx.fillStyle='#274c3e';ctx.font='bold 46px Microsoft JhengHei';ctx.fillText(model.state.profile.name,80,348,660);ctx.font='24px Microsoft JhengHei';ctx.fillText('已完成10篇神怪異聞的閱讀冒險。',80,408);ctx.font='20px Microsoft JhengHei';ctx.fillText('最終成績',80,482);ctx.font='58px PMingLiU,serif';ctx.fillText(model.grade+' / 100',76,554);ctx.font='18px Microsoft JhengHei';ctx.fillStyle='#6a7d66';ctx.fillText('等級 LV.'+model.level+' · 首答答對 '+model.firstCorrect+' / 30題',80,603);ctx.fillText('總經驗值÷10＝成績；首次答對2分，第二次1分，第三次起0分。',80,640);ctx.fillText(new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',dateStyle:'long'}).format(new Date()),80,716);
  try{const img=new Image();img.src=GAME_CHARACTER_ASSETS[model.state.profile.gender].fullbody.data;await img.decode();ctx.drawImage(img,760,110,400,600);}catch(_){}canvas.toBlob(blob=>{if(blob)download('異聞歸途_方案A_通關證書.png',blob,'image/png');});
}
  function updateContinue(){const b=$('#continue-game');b.hidden=!saveRaw;if(saveRaw)b.textContent=`${saveRaw.migration?'接續旅程（舊檔已更新）':'繼續旅程'} · ${saveRaw.profile.name}／第${saveRaw.chapter+1}篇`;}
  function formValid(){let valid=false;try{GameRules.profile({name:$('#player-name').value,gender:selectedGender});valid=true;}catch(_){}$('#start-game').disabled=!valid;$('#preview-3d').disabled=!valid;$('#form-note').classList.remove('error');$('#form-note').textContent=valid?`${$('#player-name').value.trim()}，你的異聞之旅即將開始。`:'請輸入1～12個字的名字，再選擇角色。';}
  function accessCodeChanged(){const input=$('#access-code'),ok=GameRules.freeSelectionCode(input.value),note=$('#access-note');input.setAttribute('aria-invalid',String(!!input.value.trim()&&!ok));note.textContent=ok?'自由選關已啟用：啟程後可開啟任意關卡。':input.value.trim()?'代碼未符合，仍可正常依序遊玩。':'選填；有代碼可啟用自由選關。';note.classList.toggle('enabled',ok);}
  $('#cover-art').innerHTML=GameArt.landscape();$('#male-preview').innerHTML=GameArt.student('male',true);$('#female-preview').innerHTML=GameArt.student('female',true);
  for(const [id,icon,label] of [['book-button','book','圖鑑'],['bag-button','bag','背包'],['journal-button','map','紀錄'],['save-button','save','存檔']])$('#'+id).innerHTML=GameArt.icon(icon)+`<span>${label}</span>`;
  try{for(const key of [STORAGE,PREVIOUS_30_STORAGE,PREVIOUS_PRINCIPLES_STORAGE,PREVIOUS_PISA_STORAGE,PREVIOUS_STORAGE,LEGACY_STORAGE]){const raw=localStorage.getItem(key);if(raw===null)continue;try{saveRaw=new GameRules.Adventure(C,null,JSON.parse(raw)).snapshot();}catch(_){toast('存檔未通過驗證，已保留原始資料。請匯入備份存檔，或開始新旅程。');}break;}}catch(_){saveRaw=null;}
  try{const settings=JSON.parse(localStorage.getItem(SETTINGS)||'{}');sound=!!settings.sound;big=!!settings.big;gentle=!!settings.gentle;}catch(_){}document.body.classList.toggle('gentle-battle',gentle);document.body.classList.toggle('big-text',big);
  updateContinue();
  on('#player-name','input',formValid);$$('[data-gender]').forEach(b=>b.addEventListener('click',()=>{selectedGender=b.dataset.gender;$$('[data-gender]').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));formValid();}));
  on('#access-code','input',accessCodeChanged);
  on('#character-form','submit',e=>{e.preventDefault();try{const person=GameRules.profile({name:$('#player-name').value,gender:selectedGender});if(saveRaw)try{localStorage.setItem(STORAGE+'-previous',JSON.stringify(saveRaw));}catch(_){}clearModals();boot(person,null);}catch(err){$('#form-note').textContent=err.message;$('#form-note').classList.add('error');}});
  on('#preview-3d','click',previewMenu);on('#continue-game','click',()=>boot(null,saveRaw));on('#import-title','click',()=>$('#import-file').click());
  on('#import-file','change',async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>1000000)throw new Error('存檔檔案過大。');const raw=JSON.parse(await file.text());const checked=new GameRules.Adventure(C,null,raw);const validated=checked.snapshot();clearModals();boot(null,validated);const replay=validated.migration?.matching_replay?.some(id=>!checked.completedIds.includes(id));toast(replay?'存檔已讀取；舊版未保存的麒麟配對需重新完成，已領獎勵不重發。':'存檔已讀取。');}catch(err){toast('無法匯入：'+err.message);}e.target.value='';});
  on('#pause-button','click',pause);on('#interact-button','click',()=>{if(canMove()){if(model.state.claimed.length===C.chapters.length)portal();else world.interact();}});on('#book-button','click',()=>{if(canMove())atlas();});on('#bag-button','click',()=>{if(canMove())inventory();});on('#journal-button','click',()=>{if(canMove())journal();});on('#save-button','click',()=>{persist();toast('旅程已保存。');});
  $$('[data-map-go]').forEach(b=>b.addEventListener('click',()=>{if(canMove())world.approach(b.dataset.mapGo);}));
  $$('[data-dx]').forEach(b=>{b.addEventListener('pointerdown',e=>{e.preventDefault();if(!canMove())return;b.setPointerCapture(e.pointerId);world.touch={x:Number(b.dataset.dx),y:Number(b.dataset.dy)};});for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,()=>{if(world)world.touch={x:0,y:0};});});
  document.addEventListener('keydown',e=>{
    if(specialActive)return;
    if(modals.length){if(e.key.toLowerCase()==='b'&&['quiz','correct','incorrect','battle-rest','ending'].includes(modals.at(-1)?.kind)){e.preventDefault();const bagControl=$('#question-bag, #result-bag');if(bagControl)bagControl.click();else inventory();return;}if(e.key==='Escape'){e.preventDefault();pop();return;}if(e.key==='Tab'){const focusables=$$('#modal-root button:not(:disabled), #modal-root a, #modal-root input, #modal-root summary');if(!focusables.length)return;const first=focusables[0],last=focusables.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}if(modals.at(-1)?.kind==='quiz'&&['1','2','3','4'].includes(e.key)){e.preventDefault();$(`[data-answer="${'ABCD'[Number(e.key)-1]}"]`)?.click();}return;}
    if(!canMove())return;if(e.key==='Enter'||e.key.toLowerCase()==='e'){e.preventDefault();if(model.state.claimed.length===C.chapters.length)portal();else world.interact();}else if(e.key==='Escape'){e.preventDefault();pause();}else if(e.key.toLowerCase()==='j'){e.preventDefault();atlas();}else if(e.key.toLowerCase()==='b'){e.preventDefault();inventory();}else if(e.key.toLowerCase()==='m'){e.preventDefault();journal();}
  });
  window.addEventListener('blur',()=>{if(world)world.touch={x:0,y:0};persist();});window.addEventListener('beforeunload',persist);document.addEventListener('visibilitychange',()=>{if(document.hidden)persist();});
  root.RpgApp={get model(){return model;},get world(){return world;},get screen(){return specialActive?'3d':modals.at(-1)?.kind||($('#play').hidden?'title':'overworld');}};
})(globalThis);
