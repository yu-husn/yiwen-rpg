(function(root){
  'use strict';
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function complete(q,pairs){return !!q.matching&&!!pairs&&typeof pairs==='object'&&!Array.isArray(pairs)&&Object.keys(pairs).length===q.matching.parts.length&&q.matching.parts.every(p=>Object.hasOwn(pairs,p.id)&&q.matching.animals.some(a=>a.id===pairs[p.id]))&&new Set(Object.values(pairs)).size===q.matching.parts.length;}
  function correct(q,pairs){return complete(q,pairs)&&q.matching.parts.every(p=>pairs[p.id]===p.animal);}
  function markup(q){
    const art=root.GAME_QUESTION_ART?.[q.id],cfg=q.matching,w=art?.width||1217,h=art?.height||1292;
    return `<section class="qilin-matching" data-matching-question="${esc(q.id)}"><p class="matching-instructions">先點選部位，再選一張動物圖片。四組都選好後，按「確認配對」；全部正確才能通關。</p><div class="matching-workspace"><figure class="matching-figure"><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="麒麟的身、尾、蹄、背以紅色圓圈標示"><image href="${esc(art?.src||'')}" width="${w}" height="${h}"/>${cfg.parts.map(p=>{const c=p.circle;return `<g class="matching-circle" data-matching-circle="${esc(p.id)}"><ellipse cx="${c.x*w}" cy="${c.y*h}" rx="${c.rx*w}" ry="${c.ry*h}"/><rect x="${c.labelX*w-36}" y="${c.labelY*h-33}" width="72" height="66" rx="12"/><text x="${c.labelX*w}" y="${c.labelY*h+18}" text-anchor="middle">${esc(p.label)}</text></g>`;}).join('')}</svg><figcaption>以原文「麇身牛尾，鹿蹄馬背」核對圖片。</figcaption></figure><div class="matching-slots" aria-label="選擇要配對的部位">${cfg.parts.map(p=>`<button type="button" data-matching-part="${esc(p.id)}" aria-pressed="false"><b>${esc(p.label)}</b><span data-matching-value="${esc(p.id)}">尚未配對</span></button>`).join('')}</div></div><div class="matching-animals" aria-label="四種動物圖片">${cfg.animals.map(a=>`<button type="button" data-matching-animal="${esc(a.id)}" aria-label="選擇${esc(a.label)}圖片"><img src="${esc(root.GAME_MATCHING_ART?.[a.id]?.data||'')}" alt="${esc(a.alt)}"><strong>${esc(a.label)}</strong><small>${esc(a.note||'')}</small></button>`).join('')}</div><p class="matching-status" data-matching-status role="status">先選「身」，再選一種動物。</p><button type="button" class="button primary matching-submit" data-matching-submit disabled>確認配對</button></section>`;
  }
  function bind(host,q,{draft={},onChange,onSubmit}={}){
    const panel=host.querySelector('[data-matching-question="'+q.id+'"]');if(!panel)return;
    const cfg=q.matching,pairs={};for(const p of cfg.parts)if(cfg.animals.some(a=>a.id===draft[p.id]))pairs[p.id]=draft[p.id];let active=cfg.parts[0].id;
    const listen=(selector,fn)=>panel.querySelectorAll(selector).forEach(el=>el.addEventListener('click',()=>fn(el)));
    function render(){
      for(const p of cfg.parts){const el=panel.querySelector('[data-matching-part="'+p.id+'"]'),animal=cfg.animals.find(a=>a.id===pairs[p.id]);el.setAttribute('aria-pressed',String(active===p.id));el.setAttribute('aria-label',p.label+'：'+(animal?.label||'尚未配對'));panel.querySelector('[data-matching-value="'+p.id+'"]').textContent=animal?.label||'尚未配對';panel.querySelector('[data-matching-circle="'+p.id+'"]').classList.toggle('is-selected',active===p.id);}
      panel.querySelectorAll('[data-matching-animal]').forEach(el=>el.classList.toggle('is-assigned',Object.values(pairs).includes(el.dataset.matchingAnimal)));
      const count=Object.keys(pairs).length;panel.querySelector('[data-matching-submit]').disabled=!complete(q,pairs);panel.querySelector('[data-matching-status]').textContent=complete(q,pairs)?'四組已選好，可以確認配對。':`已配對${count}/4組 · 現在選擇「${cfg.parts.find(p=>p.id===active).label}」對應的動物。`;
    }
    listen('[data-matching-part]',el=>{active=el.dataset.matchingPart;render();});
    listen('[data-matching-animal]',el=>{const animal=el.dataset.matchingAnimal;for(const p of cfg.parts)if(p.id!==active&&pairs[p.id]===animal)delete pairs[p.id];pairs[active]=animal;const next=cfg.parts.find(p=>!pairs[p.id]);if(next)active=next.id;onChange?.({...pairs});render();});
    listen('[data-matching-submit]',()=>{if(complete(q,pairs))onSubmit?.({...pairs});});render();
  }
  root.GameMatching={complete,correct,markup,bind};if(typeof module==='object'&&module.exports)module.exports=root.GameMatching;
})(globalThis);
