(function(root){
  'use strict';
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const forecast={dragon:'龍抬起前頸，正在聚起水息。',qilin:'麒麟抬起前蹄，準備踏出瑞光。',ape:'白耳猩猩舉起雙臂，準備重擊。',blackdragon:'驪龍睜眼盯住你，頷下相連的寶珠隨抬頭而晃動，玄淵龍息正在聚起。',mouse:'衣冠怪鼠收攏紅袖，準備前撲。',daoMaster:'自外入者掌心聚起銀光，準備推掌。',snake:'大蛇縮起頸部、張開嘴，準備突襲。',ghostKing:'鬼王抬起手掌，幽光正在聚集。',bird:'大鳥揚起雙翼，準備捲起羽風。',weaver:'織女雙手拉開，天絲即將收束。'};
  function state(model){
    if(model.readingProgress)return model.readingProgress;
    if(model.shields)return model.shields;
    const total=model.chapter.q?.length||Math.max(1,Math.round(model.enemyMaxHP/20));
    const broken=model.chapter.q?model.chapter.q.filter(id=>model.state.answered?.includes(id)).length:Math.max(0,Math.min(total,Math.round((model.enemyMaxHP-model.enemyHP)/20)));
    return {total,broken,remaining:total-broken};
  }
  function progress(model){
    const s=state(model);
    return '<aside class="battle-reading-progress" data-reading-progress="'+s.broken+'/'+s.total+'"><strong>閱讀進度</strong><span>已完成 '+s.broken+' / '+s.total+' 題</span><div class="reading-step-dots" aria-hidden="true">'+Array.from({length:s.total},(_,i)=>'<i class="'+(i<s.broken?'done':'')+'">'+(i<s.broken?'✓':i+1)+'</i>').join('')+'</div></aside>';
  }
  function intent(cfg){return `<aside class="battle-intent"><strong>招式預告 · ${esc(cfg.move)}</strong><p>${esc(forecast[cfg.key]||'守護者正在蓄力。')}</p><small>文章與考題已在下方，依原文判斷即可出招；需要時可使用道具或查看提示。</small></aside>`;}
  function clue(chapter,q){
    const text=String(chapter.reading?.text||''),paras=text.split(/\n+/).map(p=>p.trim()).filter(Boolean);
    const reference=String(q.evidence||'')+' '+String(q.hint||''),grams=new Set();
    for(let i=0;i<reference.length-2;i++){const part=reference.slice(i,i+3);if(!/[\s，。；：「」！？、]/.test(part))grams.add(part);}
    let best={quote:paras[0]||'',paragraph:1,score:-1};
    paras.forEach((p,index)=>{const sentences=p.match(/[^。！？]+[。！？]?/g)||[p];sentences.forEach(sentence=>{const s=sentence.trim();if(s.length<8)return;let score=0;for(const g of grams)if(s.includes(g))score+=3;if(reference.includes(s))score+=20;score/=Math.sqrt(Math.max(1,s.length/80));if(score>best.score)best={quote:s,paragraph:index+1,score};});});
    if(best.quote.length>240){const fragments=best.quote.match(/[^；;]+[；;]?/g)||[best.quote];const short=fragments.find(s=>s.length<=240&&[...grams].some(g=>s.includes(g)));if(short)best.quote=short.trim();}
    return {hint:String(q.hint||'重讀選文，找出支持判斷的文字。'),quote:best.quote,paragraph:best.paragraph};
  }
  function clueMarkup(chapter,q){const c=clue(chapter,q);return `<aside class="battle-source-clue"><strong>原文線索 · 第${c.paragraph}段</strong><blockquote>${esc(c.quote)}</blockquote><p>${esc(c.hint)}</p></aside>`;}
  root.GameBattleShields={state,progress,intent,clue,clueMarkup};
  if(typeof module!=='undefined'&&module.exports)module.exports=root.GameBattleShields;
})(globalThis);
