(function(root){
  'use strict';
  function normalize(event){
    if(event?.item==='guard'&&event.guardActivated===true)return {item:'guard'};
    if(event?.item!=='heal'||!Number.isFinite(event.healed)||event.healed<1)return null;
    return {item:'heal',healed:Math.min(30,Math.floor(event.healed))};
  }
  function effect(event){
    const action=normalize(event);if(!action)return '';
    const guard=action.item==='guard',label=guard?'護心盾 · 防護展開':'回神露 · 生命回復';
    if(guard)return `<div class="battle-item-cue guard-cue" role="status">${label}<small>下一次反擊傷害減半</small></div>`;
    const motes=Array.from({length:16},(_,i)=>{
      const x=153+(i*47)%190,y=366+(i*19)%77,dx=(i%2?1:-1)*(9+i%4*5),dy=-100-i%5*20;
      return `<circle class="item-heal-mote" cx="${x}" cy="${y}" r="${1.3+i%3*.7}" style="--mote-delay:${i*.045}s;--mote-x:${dx}px;--mote-y:${dy}px"/>`;
    }).join('');
    const petals=Array.from({length:8},(_,i)=>`<path class="heal-petal" d="M250 440 Q258 424 275 440 Q258 452 250 440Z" transform="rotate(${i*45} 250 440)"/>`).join('');
    return `<svg class="battle-item-light healing-light" data-item-effect="heal" viewBox="0 0 1000 500" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="heal-thread" x1="0" y1="1" x2="0" y2="0"><stop stop-color="#e4c886"/><stop offset=".5" stop-color="#a3e9b9"/><stop offset="1" stop-color="#f5f1c8" stop-opacity="0"/></linearGradient><radialGradient id="heal-bloom"><stop stop-color="#c6ebbd" stop-opacity=".26"/><stop offset="1" stop-color="#75ba96" stop-opacity="0"/></radialGradient><filter id="heal-soft"><feGaussianBlur stdDeviation="2"/></filter></defs><ellipse class="heal-bloom" cx="250" cy="345" rx="114" ry="137" fill="url(#heal-bloom)"/><g class="heal-floor"><ellipse cx="250" cy="440" rx="108" ry="20"/><ellipse cx="250" cy="440" rx="90" ry="14"/>${petals}</g><g class="heal-ribbons" stroke="url(#heal-thread)"><path d="M182 430 C121 345 323 358 270 209"/><path d="M213 438 C345 379 152 304 246 185"/><path d="M287 435 C357 352 207 323 251 232"/></g><g class="heal-motes">${motes}</g><g class="heal-glints"><path d="M196 290V307M188 299H204"/><path d="M309 350V364M302 357H316"/><path d="M265 239V252M259 246H271"/></g></svg><span class="battle-heal-number">＋${action.healed}<small>HP</small></span><div class="battle-item-cue heal-cue" role="status">${label}<small>回復${action.healed}生命值</small></div>`;
  }
  function protection(active,blocked=false){
    if(!active&&!blocked)return '';
    const art=root.GAME_SHOP_ART?.assets.guard;
    const paper=art?.data?`<img class="guard-papercut" src="${art.data}" alt="" width="${art.width}" height="${art.height}">`:'';
    return `<div class="battle-protection" data-guard-state="${blocked?'impact':'active'}" aria-hidden="true"><svg class="guard-ward" viewBox="0 0 1000 500" preserveAspectRatio="none"><defs><linearGradient id="guard-edge" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f7edbb"/><stop offset=".5" stop-color="#a7d6c5"/><stop offset="1" stop-color="#d6bc7b"/></linearGradient></defs><ellipse class="guard-dome" cx="250" cy="318" rx="94" ry="147"/><path class="guard-front" d="M275 183 C367 229 384 351 302 438"/><ellipse class="guard-ground" cx="250" cy="442" rx="105" ry="18"/><ellipse class="guard-impact-ring" cx="320" cy="315" rx="66" ry="106"/></svg>${paper}</div>`;
  }
  root.GameItemFX={normalize,effect,protection};
  if(typeof module!=='undefined'&&module.exports)module.exports=root.GameItemFX;
})(globalThis);
