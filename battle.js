(function(root){
  'use strict';
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const opponent={C02:['dragon','龍紋守護者','龍紋試煉'],C03:['qilin','麒麟','辨形試煉'],C04:['ape','白耳猩猩','招搖山試煉'],C05:['blackdragon','驪龍','深淵取珠試煉'],C06:['mouse','衣冠怪鼠','破除恐懼'],C07:['daoMaster','自外入者','茅山銀火試煉'],C08:['snake','庸嶺大蛇','李寄協作戰'],C09:['ghostKing','鬼王','鬼國解惑試煉'],C10:['bird','王次仲所化大鳥','飛羽試煉'],C11:['weaver','織女','天衣試煉']};
  const effects={C02:['tide','龍紋水嘯'],C03:['gold','瑞蹄踏光'],C04:['leaf','白耳震地'],C05:['tide','玄淵龍息'],C06:['ember','赤衣爪擊'],C07:['silver','銀焰咒'],C08:['leaf','庸嶺蛇擊'],C09:['ghost','鬼火回響'],C10:['silver','飛羽旋風'],C11:['gold','天絲織陣']};
  function info(chapter){const [key,name,title]=opponent[chapter.id],[element,move]=effects[chapter.id];return {key,name,title,element,move,art:root.GAME_MAP_ART?.creatures[key],action:root.GAME_ACTION_ART?.assets[key]};}
  function figure(key,label,fallback){
    const action=root.GAME_ACTION_ART?.assets[key];
    return action?`<span class="battle-action-sheet" role="img" aria-label="${esc(label)}" data-action="${key}" style="background-image:url('${action.data}')"></span>`:`<img src="${fallback.data}" alt="${esc(label)}">`;
  }
  function breath(cfg){
    const id='breath-'+cfg.key;
    const curves=['M500 6 C429 0 420 61 343 41 S201 45 35 83','M500 6 C432 9 424 70 344 49 S194 68 25 96','M500 6 C435 17 423 83 340 58 S191 85 16 113','M500 6 C434 13 421 53 341 36 S197 36 43 69','M500 6 C430 20 424 89 346 70 S198 96 29 126'];
    return `<svg class="battle-dragon-breath" viewBox="0 0 500 150" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" x1="1" x2="0"><stop offset="0" stop-color="#fffbe7"/><stop offset=".35" stop-color="#d2f4ef"/><stop offset="1" stop-color="#8bdde7" stop-opacity="0"/></linearGradient></defs><path class="breath-mist" pathLength="1" d="M500 6 C390 6 405 51 333 45 S164 47 18 101"/><g stroke="url(#${id})">${curves.map((d,i)=>`<path class="breath-thread" d="${d}" pathLength="1" style="--breath-delay:${i*24}ms"/>`).join('')}</g>${root.GameCombatVFX?.breathFront(cfg.key)||''}</svg>`;
  }
  const percent=(hp,max)=>Math.max(0,Math.min(100,hp/max*100)).toFixed(2)+'%';
  function trails(cfg,correct,finisher=false){
    if(!correct&&root.GameMonsterVFX){const effect=root.GameMonsterVFX.render(cfg);if(effect)return effect;}
    if(root.GameCombatVFX)return root.GameCombatVFX.crescent({key:cfg.key,element:cfg.element,correct,finisher,power:cfg.power||20});
    const type=correct?'blade':cfg.element,id='energy-'+cfg.key+'-'+(correct?'hero':'foe');
    const shapes={
      blade:['M225 213 C378 255 601 190 808 101','M251 227 C436 252 654 160 825 86','M287 238 C470 233 654 175 797 122'],
      tide:['M225 200 C323 103 376 262 463 172 S649 107 803 155','M239 211 C330 131 380 250 474 187 S668 122 816 168','M267 220 C363 151 413 248 492 200 S673 148 789 180'],
      leaf:['M236 222 Q475 60 808 125','M239 237 Q492 94 819 149','M263 253 Q518 135 800 172'],
      silver:['M225 204 Q506 168 811 123','M250 221 Q516 193 800 141','M285 232 Q558 208 826 156'],
      ghost:['M228 204 C380 93 494 260 443 205 S597 111 806 143','M239 220 C383 133 508 265 471 213 S630 136 818 165','M269 235 C436 185 554 253 601 207 S724 165 796 179'],
      gold:['M227 205 C405 243 577 99 808 137','M238 222 C425 247 601 125 817 154','M267 237 C437 247 625 151 794 175'],
      ember:['M228 218 C371 256 404 113 510 178 S702 105 809 151','M248 231 C385 252 431 147 531 194 S713 134 818 166','M278 238 C414 254 463 176 555 209 S723 162 796 183']
    };
    const paths=shapes[type]||shapes.blade;
    return `<svg class="battle-energy energy-${type}${correct?'':' energy-return'}" viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="currentColor" stop-opacity="0"/><stop offset=".28" stop-color="currentColor" stop-opacity=".5"/><stop offset=".73" stop-color="#fff8e1"/><stop offset="1" stop-color="currentColor" stop-opacity=".08"/></linearGradient><filter id="${id}-soft" x="-10%" y="-35%" width="120%" height="170%"><feGaussianBlur stdDeviation="1.25"/></filter></defs><g class="energy-halo" filter="url(#${id}-soft)">${paths.map(d=>`<path d="${d}" pathLength="1"/>`).join('')}</g><g class="energy-threads" stroke="url(#${id})">${paths.map((d,i)=>`<path d="${d}" pathLength="1" style="--thread-delay:${i*55}ms"/>`).join('')}</g></svg>`;
  }
  function bar(name,hp,max,side,before=hp){const count=before===hp?`HP ${hp} / ${max}`:`<span class="battle-hp-count"><span class="battle-hp-before" aria-hidden="true">HP ${before} / ${max}</span><span class="battle-hp-after">HP ${hp} / ${max}</span></span>`;return `<div class="battle-vital ${side}${side==='hero'&&hp<=max*.3?' vital-danger':''}"><div><strong title="${esc(name)}">${esc(name)}</strong><span>${count}</span></div><div class="battle-meter" style="--hp-now:${percent(hp,max)};--hp-before:${percent(before,max)}"><i class="battle-hp-echo" aria-hidden="true"></i><progress max="${max}" value="${hp}" aria-label="${side==='hero'?'玩家生命值':'對手生命值'}"></progress></div></div>`;}
  function impact(result,finisher,cfg){
    const count=finisher?14:8,shards=Array.from({length:count},(_,i)=>{const a=(i*360/count-30)*Math.PI/180,r=(finisher?72:44)+(i%3)*13;return `<i style="--sx:${Math.cos(a)*r}px;--sy:${Math.sin(a)*r}px;--sr:${i*47}deg;--sd:${i%3*25}ms"></i>`;}).join('');
    const label=result.correct?(finisher?'終式 · 文字破陣':'文字化刃'):cfg.move;
    const mouthAttack=!result.correct&&cfg.action&&['dragon','blackdragon'].includes(cfg.key);
    return `<div class="battle-cut-in" aria-hidden="true"><small>${result.correct?'找到依據，擊破防禦':'神怪反擊'}</small><strong>${label}</strong></div>${mouthAttack?'':trails(cfg,result.correct,finisher)}<div class="battle-hit-ring" aria-hidden="true"></div><div class="battle-shards" aria-hidden="true">${shards}</div><span class="battle-float ${result.correct?'on-enemy':'on-hero'}"><small>${result.correct?(finisher?'最後一擊':'命中'):(result.guarded?'護心盾減傷':'受到反擊')}</small>−${result.damage}</span>${result.revived?'<span class="battle-revive">舊版護身符發動 · 生命值回復50</span>':''}${finisher?'<div class="battle-victory"><small>選文已讀懂 · 本關全題完成</small><strong>本關完成</strong></div>':''}`;
  }
  function stage(model,result,itemUse){
    const use=root.GameItemFX?.normalize(itemUse);if(use)result=null;
    const cfg=info(model.chapter),background=root.GAME_MAP_ART.scenes[model.chapter.id],hero=root.GAME_CHARACTER_ASSETS[model.state.profile.gender].fullbody,enemy=cfg.art||root.GAME_MAP_ART.tokens[model.chapter.id];
    cfg.power=model.battleAttack;
    const shields=root.GameBattleShields?.state(model),finisher=!!result?.correct&&!result.repeated&&(shields?shields.remaining===0:model.enemyHP===0),effect=use?'using-'+use.item+'-item':result?(result.correct?'hero-attack':'enemy-attack'):'',flipped=['dragon','mouse','bird'].includes(cfg.key)||(!!cfg.action&&cfg.key==='snake'),danger=model.battleHP<=model.battleMaxHP*.3,heroAction=root.GAME_ACTION_ART?.assets[model.state.profile.gender];
    const beforeHero=use?.item==='heal'?Math.max(0,Math.min(model.battleMaxHP,Number.isFinite(itemUse.heroHPBefore)?itemUse.heroHPBefore:model.battleHP-use.healed)):result&&!result.correct?(result.revived?result.damage:Math.min(model.battleMaxHP,model.battleHP+result.damage)):model.battleHP,beforeEnemy=result?.correct?Math.min(model.enemyMaxHP,model.enemyHP+result.damage):model.enemyHP;
    return `<section class="reading-battle ${effect} element-${cfg.element}${finisher?' is-finisher':''}${danger?' is-danger':''}${result?.guarded?' guard-impact':''}" aria-label="${esc(cfg.title)}"><div class="battle-arena"><img class="battle-backdrop" src="${background.data}" alt=""><div class="battle-shade"></div><div class="battle-floor" aria-hidden="true"></div><div class="battle-actor battle-hero${heroAction?' has-action':''}"><span class="battle-idle-puppet motion-student">${figure(model.state.profile.gender,model.state.profile.name,hero)}</span></div><div class="battle-actor battle-enemy ${flipped?'face-left':''}${cfg.action?' has-action action-'+cfg.key:''}"${cfg.action?` style="--frame-ratio:${cfg.action.frameWidth}/${cfg.action.frameHeight}"`:''}><span class="battle-idle-puppet motion-${cfg.key}">${figure(cfg.key,cfg.name,enemy)}</span>${result&&!result.correct&&cfg.action&&['dragon','blackdragon'].includes(cfg.key)?breath(cfg):''}</div>${root.GameItemFX?.protection(!!model.battleGuard,!!result?.guarded)||''}${use?root.GameItemFX.effect(itemUse):''}${result?impact(result,finisher,cfg):''}</div>${bar(model.state.profile.name,model.battleHP,model.battleMaxHP,'hero',beforeHero)}${bar(cfg.name,model.enemyHP,model.enemyMaxHP,'enemy',beforeEnemy)}<span class="battle-versus" aria-hidden="true">對陣</span><div class="battle-status"><span>等級 LV.${model.level} · 威力 ${model.battleAttack}</span><span>墨幣 ${model.state.coins}${model.battleGuard?' · 防護已啟動':''}</span></div>${result||use?`<button type="button" class="battle-replay" data-battle-replay aria-label="重播演出，不改變分數、生命值或道具">${use?'重播光效':'重播招式'}</button>`:''}</section>${root.GameBattleShields?.progress(model)||''}${!result&&!use&&!model.ready?root.GameBattleShields?.intent(cfg)||'<p class="battle-turn-cue">你的回合 · 從文字找出破綻</p>':''}`;
  }
  function replay(stage){
    if(!stage)return false;
    const animations=stage.getAnimations?.({subtree:true})||[];
    if(animations.length){animations.forEach(a=>{a.currentTime=0;a.play();});return true;}
    // A clone restarts CSS animations in browsers without the Web Animations API.
    const copy=stage.cloneNode(true);stage.replaceWith(copy);bind(copy);return true;
  }
  function bind(host){host.querySelectorAll('[data-battle-replay]').forEach(b=>{b.onclick=()=>replay(b.closest('.reading-battle'));});}
  root.GameBattle={info,stage,replay,bind,clueMarkup:(chapter,q)=>root.GameBattleShields?.clueMarkup(chapter,q)||''};
})(globalThis);
