(function (root) {
  'use strict';
  const SAVE_VERSION = 6;
  const ITEM_LIMIT = 9;
  const itemCount=value=>Number.isInteger(value)?Math.max(0,Math.min(ITEM_LIMIT,value)):0;
  const EDITION = 'A10-30-PISA-R1';
  const freeSelectionCode=value=>String(value||'').trim().toUpperCase()==='TEA';
  function examName(source) {
    const value=String(source?.exam||'');
    const match=value.match(/^(\d+)(會考|基測)(一|二)?$/);
    if(!match)return value;
    return `${Number(match[1])}年${match[2]==='會考'?'會考':match[3]?`第${match[3]}次基測`:'基測'}`;
  }
  const numbers=value=>String(value??'').replace(/\d+/g,n=>String(Number(n)));
  function passageSource(chapter) {
    return `${examName(chapter.source)}｜原第${numbers(chapter.source.question_numbers)}題`;
  }
  function questionSource(question,chapter) {
    return question.origin.kind==='original'
      ? `${examName(chapter.source)}｜原第${numbers(question.origin.original_question_number)}題`
      : `PISA新編題｜選文來源：${examName(chapter.source)}第${numbers(chapter.source.question_numbers)}題`;
  }
  function questionMarkup(question,value=question.prompt) {
    const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    return (question.prompt_emphasis||[]).reduce((html,term)=>html.replace(escape(term),`<u class="question-negative" style="text-decoration-style:double;text-underline-offset:4px">${escape(term)}</u>`),escape(value));
  }
  function battlePassage(chapter){
    const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const reading=chapter.reading||{},text=(reading.underlined_phrases||[]).reduce((html,phrase)=>html.replace(escape(phrase),`<u style="text-decoration-style:double;text-underline-offset:3px">${escape(phrase)}</u>`),escape(reading.text));
    return `<article class="battle-passage" aria-label="本關文章"><header><span>本關文章</span><h3>${escape(chapter.title)}</h3><p>${escape(chapter.source?.literary_source)}</p></header><div class="battle-passage-text" tabindex="0" aria-label="文章全文，可捲動閱讀">${text}</div></article>`;
  }
  function profile(input) {
    const name = String(input?.name || '').trim();
    if (!name || [...name].length > 12 || /[\u0000-\u001f\u007f]/.test(name)) throw new Error('請輸入1～12個字的名字。');
    if (!['male', 'female'].includes(input.gender)) throw new Error('請選擇男生或女生。');
    return { name, gender: input.gender };
  }
  class Adventure {
    constructor(content, person, saved) {
      this.content = content;
      this.questions = new Map(content.questions.map(q => [q.id, q]));
      this.listeners = new Set();
      this.state = saved ? this.validate([2,3,4,5].includes(saved.version)?this.migrateLegacy(saved):saved) : {
        version: SAVE_VERSION, edition:EDITION, profile: profile(person), chapter: 0, answered: [],bankedAnswers:[],legacyRewards:[],prologueComplete:false,
        attempts: {}, firstAttempts: {}, read: [], seen: [], claimed: [], collected: [],
        coins: 5, focus: 5, equipped: null, flags: {}, finished: false, position: null,
      };
    }
    migrateLegacy(raw) {
      const legacy=this.content.runtime['legacy_v'+raw?.version];
      if(!legacy||![2,3,4,5].includes(raw?.version)||!Number.isInteger(raw.chapter)||raw.chapter<0||raw.chapter>=legacy.chapters.length)throw new Error('舊版存檔章節無效。');
      if(raw.version>=3&&raw.edition!==legacy.edition)throw new Error('舊版存檔題庫無效。');
      const map=legacy.question_map,known=new Set(legacy.chapters.flatMap(c=>c.q));
      for(const key of ['answered','read','seen','claimed','collected'])if(!Array.isArray(raw[key])||raw[key].some(x=>typeof x!=='string'))throw new Error('舊版存檔資料不完整。');
      for(const key of ['read','seen','claimed'])if(raw[key].some(id=>!legacy.chapters.some(c=>c.id===id)))throw new Error('舊版包含不明章節。');
      const banked=raw.version>=3?raw.bankedAnswers:[],previousRewards=raw.version>=3?raw.legacyRewards:[];
      if(!Array.isArray(banked)||!Array.isArray(previousRewards)||banked.some(id=>typeof id!=='string'||!known.has(id)||raw.answered.includes(id))||previousRewards.some(id=>!legacy.chapters.some(c=>c.id===id)))throw new Error('舊版暫存進度無效。');
      if(raw.answered.some(id=>!known.has(id))||!raw.attempts||!raw.firstAttempts)throw new Error('舊版存檔題目或作答紀錄無效。');
      for(const [id,n] of Object.entries(raw.attempts))if(!known.has(id)||!Number.isInteger(n)||n<1||n>100000)throw new Error('舊版作答次數無效。');
      for(const [id,a] of Object.entries(raw.firstAttempts))if(!known.has(id)||!a||!['A','B','C','D'].includes(a.choice)||a.correct!==(a.choice===legacy.question_answers[id])||!raw.attempts[id])throw new Error('舊版首次作答無效。');
      for(const [i,c] of legacy.chapters.entries()){
        if(raw.claimed.includes(c.id)&&c.q.some(id=>!raw.answered.includes(id)))throw new Error('舊版故事書頁與題目進度不一致。');
        if(i<raw.chapter&&!raw.claimed.includes(c.id))throw new Error('舊版缺少前置章節。');
        if(i>raw.chapter&&c.q.some(id=>raw.answered.includes(id)))throw new Error('舊版包含未開放的題目。');
        if(i<=raw.chapter&&c.q.some(id=>banked.includes(id)))throw new Error('舊版暫存題目位置無效。');
      }
      for(const id of [...raw.answered,...banked,...Object.keys(raw.attempts)])if(!raw.attempts[id]||!raw.firstAttempts[id])throw new Error('舊版缺少作答紀錄。');
      const all=[...new Set([...raw.answered,...banked].map(id=>map[id]).filter(Boolean))],chapters=this.content.chapters;
      const paid=[...new Set([...raw.claimed,...previousRewards])];
      const idx=chapters.findIndex(c=>!paid.includes(c.id)||c.q.some(id=>!all.includes(id))),chapter=idx<0?chapters.length-1:idx;
      const available=new Set(chapters.slice(0,chapter+1).flatMap(c=>c.q)),rewardIds=chapters.map(c=>c.id);
      const convertRecords=obj=>Object.fromEntries(Object.entries(obj).filter(([id])=>map[id]).map(([id,v])=>[map[id],v]));
      return {...JSON.parse(JSON.stringify(raw)),version:SAVE_VERSION,edition:EDITION,profile:profile(raw.profile),chapter,
        answered:all.filter(id=>available.has(id)),bankedAnswers:all.filter(id=>!available.has(id)),
        attempts:convertRecords(raw.attempts),firstAttempts:convertRecords(raw.firstAttempts),
        claimed:chapters.slice(0,chapter).filter(c=>paid.includes(c.id)&&c.q.every(id=>all.includes(id))).map(c=>c.id),
        legacyRewards:paid.filter(id=>rewardIds.includes(id)),prologueComplete:!!raw.prologueComplete||raw.claimed.includes('C01')||raw.chapter>0,
        read:raw.read.filter(id=>rewardIds.includes(id)),seen:raw.seen.filter(id=>rewardIds.includes(id)),
        equipped:raw.equipped==='C01'?'P00':raw.equipped,finished:false,position:null,
        migration:{from_version:raw.version,retained_questions:all.length,new_questions:this.content.questions.length-Object.keys(map).length,points_per_question:this.content.rpg_rules.scoring.points_per_question,note:'只轉入題幹、選項與答案相同的紀錄；按已完成題目及已收回故事書頁換算1000 XP（經驗值），保留首答對錯。新增題目須完成，信物補分只領一次；舊版墨幣與道具不重複發放。'}};
    }
    validate(raw) {
      if (!raw || raw.version !== SAVE_VERSION || raw.edition!==EDITION || !Array.isArray(raw.answered) || !Array.isArray(raw.claimed)) throw new Error('這不是目前題庫的有效存檔。');
      const s = JSON.parse(JSON.stringify(raw));
      const free=s.flags?.freeSelection===true;
      s.profile = profile(s.profile);
      if (!Number.isInteger(s.chapter) || s.chapter < 0 || s.chapter >= this.content.chapters.length) throw new Error('存檔章節無效。');
      for (const key of ['answered', 'read', 'seen', 'claimed', 'collected','bankedAnswers','legacyRewards']) {
        if (!Array.isArray(s[key]) || s[key].some(x => typeof x !== 'string')) throw new Error('存檔資料不完整。');
        s[key] = [...new Set(s[key])];
      }
      if ([...s.answered,...s.bankedAnswers].some(id => !this.questions.has(id))) throw new Error('存檔包含不明題目。');
      if(s.bankedAnswers.some(id=>s.answered.includes(id)))throw new Error('暫存題目與主線進度重複。');
      const chapterIds = this.content.chapters.map(c => c.id);
      for (const key of ['read', 'seen', 'claimed','legacyRewards']) if (s[key].some(id => !chapterIds.includes(id))) throw new Error('存檔包含不明章節。');
      for (let i = 0; i < this.content.chapters.length; i++) {
        const c = this.content.chapters[i];
        if (s.claimed.includes(c.id) && c.q.some(id => !s.answered.includes(id))) throw new Error('存檔任務進度不一致。');
        if (!free&&i < s.chapter && !s.claimed.includes(c.id)) throw new Error('存檔缺少前置章節。');
        if (!free&&i > s.chapter && c.q.some(id => s.answered.includes(id))) throw new Error('存檔包含未開放的題目。');
        if(!free&&i<=s.chapter&&c.q.some(id=>s.bankedAnswers.includes(id)))throw new Error('暫存題目應已加入目前進度。');
      }
      if (!s.attempts || typeof s.attempts !== 'object' || !s.firstAttempts || typeof s.firstAttempts !== 'object') throw new Error('存檔作答紀錄不完整。');
      for (const [id, value] of Object.entries(s.attempts)) if (!this.questions.has(id) || !Number.isInteger(value) || value < 1 || value > 100000) throw new Error('存檔作答次數無效。');
      for (const [id, value] of Object.entries(s.firstAttempts)) if (!this.questions.has(id) || !value || !['A','B','C','D'].includes(value.choice) || value.correct!==(value.choice===this.questions.get(id).answer) || !s.attempts[id]) throw new Error('存檔首次作答無效。');
      for (const id of [...s.answered,...s.bankedAnswers,...Object.keys(s.attempts)]) if (!s.attempts[id] || !s.firstAttempts[id]) throw new Error('存檔缺少作答紀錄。');
      s.coins = Math.max(0, Math.min(999, Number(s.coins) || 0));
      s.focus = Math.max(0, Math.min(6, Number(s.focus) || 0));
      s.flags = s.flags && typeof s.flags === 'object' && !Array.isArray(s.flags) ? s.flags : {};
      if(free)s.flags.freeSelection=true;else delete s.flags.freeSelection;
      if(s.flags.scoringPolicy==='attempt-20-10-0'){
        const earned=s.flags.earnedXP;if(!earned||typeof earned!=='object'||Array.isArray(earned))throw new Error('存檔經驗值紀錄不完整。');
        for(const [id,xp] of Object.entries(earned))if(![...s.answered,...s.bankedAnswers].includes(id)||![0,10,20].includes(xp))throw new Error('存檔經驗值無效。');
        for(const id of [...s.answered,...s.bankedAnswers])if(!Object.hasOwn(earned,id))throw new Error('存檔缺少已完成題目的經驗值。');
      }
      s.flags.atlasViewed=[...new Set(Array.isArray(s.flags.atlasViewed)?s.flags.atlasViewed:[])].filter(id=>(this.content.atlas?.entries||[]).some(e=>e.id===id&&(e.chapter==='P00'?s.prologueComplete:free||this.content.chapters.findIndex(c=>c.id===e.chapter)<=s.chapter)));
      const items=s.flags.combatItems;
      s.flags.combatItems={heal:itemCount(items?.heal),guard:itemCount(items?.guard)};
      // Retire the old attack upgrade without charging existing players twice.
      if(s.flags.combatPower===true){
        if(s.flags.combatPowerRefunded!==true)s.coins=Math.min(999,s.coins+15);
        s.flags.combatPower=false;s.flags.combatPowerRefunded=true;
      }
      s.prologueComplete=!!s.prologueComplete;
      if (s.equipped && ![...s.claimed,...s.legacyRewards,...(s.prologueComplete?['P00']:[])].includes(s.equipped)) s.equipped = null;
      s.finished = !!s.finished && this.content.chapters.every(c => s.claimed.includes(c.id));
      s.position = s.position && Number.isFinite(s.position.x) && Number.isFinite(s.position.y) ? {x: Math.max(85, Math.min(1040, s.position.x)), y: Math.max(345, Math.min(661, s.position.y))} : null;
      return s;
    }
    get chapter() { return this.content.chapters[this.state.chapter]; }
    get freeSelection(){return this.state.flags.freeSelection===true;}
    enableFreeSelection(code){if(!freeSelectionCode(code))return false;this.state.flags.freeSelection=true;this.state.answered=[...new Set([...this.state.answered,...this.state.bankedAnswers])];this.state.bankedAnswers=[];this.emit('access');return true;}
    selectChapter(id){if(!this.freeSelection)return false;const i=this.content.chapters.findIndex(c=>c.id===id);if(i<0)return false;this.state.chapter=i;this.state.position=null;this.emit('chapter');return true;}
    get completedIds(){return [...new Set([...this.state.answered,...this.state.bankedAnswers])];}
    get completedCount(){return this.completedIds.length;}
    get rewardIds(){return [...new Set([...(this.state.prologueComplete?['P00']:[]),...this.state.claimed,...this.state.legacyRewards])];}
    get placedTokens(){const ids=this.state.flags.bookPlaced;return Array.isArray(ids)?[...new Set(ids)].filter(id=>this.rewardIds.includes(id)&&this.content.chapters.some(c=>c.id===id)):[];}
    placeToken(id){if(!this.content.chapters.some(c=>c.id===id)||!this.rewardIds.includes(id)||this.placedTokens.includes(id))return false;this.state.flags.bookPlaced=[...this.placedTokens,id];this.emit('book-place',{id});return true;}
    get rewardPaid(){return this.state.legacyRewards.includes(this.chapter.id);}
    atlasUnlocked(id){const e=this.content.atlas?.entries.find(e=>e.id===id);if(!e)return false;return e.chapter==='P00'?this.state.prologueComplete:this.freeSelection||this.content.chapters.findIndex(c=>c.id===e.chapter)<=this.state.chapter;}
    get atlasViewed(){return [...new Set(Array.isArray(this.state.flags.atlasViewed)?this.state.flags.atlasViewed:[])].filter(id=>this.atlasUnlocked(id));}
    viewAtlas(id){if(!this.atlasUnlocked(id)||this.atlasViewed.includes(id))return false;this.state.flags.atlasViewed=[...this.atlasViewed,id];this.emit('atlas-view',{id});return true;}
    get claimBonus() { return 100-this.chapter.q.length*20; }
    enableAttemptScoring(){if(this.state.flags.scoringPolicy==='attempt-20-10-0')return;this.state.flags.earnedXP=Object.fromEntries(this.completedIds.map(id=>[id,20]));this.state.flags.scoringPolicy='attempt-20-10-0';}
    questionXP(id){if(!this.completedIds.includes(id))return 0;return this.state.flags.scoringPolicy==='attempt-20-10-0'?(this.state.flags.earnedXP?.[id]??20):20;}
    get xp() { return this.completedIds.reduce((sum,id)=>sum+this.questionXP(id),0)+this.content.chapters.filter(c=>this.state.claimed.includes(c.id)).reduce((sum,c)=>sum+100-c.q.length*20,0); }
    get grade(){return this.xp/10;}
    chapterXP(id){const c=this.content.chapters.find(c=>c.id===id);return c?c.q.reduce((n,qid)=>n+this.questionXP(qid),0)+(this.state.claimed.includes(id)?100-c.q.length*20:0):0;}
    get level() { return Math.min(10, 1 + Math.floor(this.xp / 100)); }
    get maxFocus() { return this.state.equipped ? 6 : 5; }
    get pending() { return this.chapter.q.map(id => this.questions.get(id)).find(q => !this.state.answered.includes(q.id)); }
    get readingProgress(){const total=this.chapter.q.length,broken=this.chapter.q.filter(id=>this.state.answered.includes(id)).length;return {total,broken,remaining:total-broken};}
    get shields(){return this.readingProgress;}
    get ready() { return this.chapter.q.every(id => this.state.answered.includes(id)); }
    get claimed() { return this.state.claimed.includes(this.chapter.id); }
    get firstCorrect() { return Object.values(this.state.firstAttempts).filter(x => x.correct).length; }
    get score(){return this.xp;}
    get maxScore(){return this.content.chapters.length*100;}
    get battleMaxHP(){return 100+(this.level-1)*5+(this.state.equipped?5:0);}
    get battleHP(){const hp=this.state.flags.combatHP;return Number.isFinite(hp)?Math.max(0,Math.min(this.battleMaxHP,Math.floor(hp))):this.battleMaxHP;}
    get battleAttack(){return 20;}
    get battleGuard(){return this.state.flags.combatGuard===true;}
    get battleItems(){const items=this.state.flags.combatItems;return {heal:itemCount(items?.heal),guard:itemCount(items?.guard)};}
    get battleItemLimit(){return ITEM_LIMIT;}
    get battleRevive(){return this.state.flags.combatRevive===true;}
    get enemyMaxHP(){return this.chapter.q.length*20;}
    get enemyHP(){return this.readingProgress.remaining*20;}
    buyBattle(kind){
      const costs={heal:10,guard:18},cost=Object.hasOwn(costs,kind)?costs[kind]:0,items=this.battleItems;
      if(!cost||this.state.coins<cost||items[kind]>=ITEM_LIMIT)return false;
      this.state.coins-=cost;this.state.flags.combatItems={...items,[kind]:items[kind]+1};
      this.emit('shop',{item:kind,quantity:this.state.flags.combatItems[kind]});return true;
    }
    useBattleItem(kind){
      const items=this.battleItems;
      if(!Object.hasOwn(items,kind)||items[kind]<1||kind==='heal'&&this.battleHP>=this.battleMaxHP||kind==='guard'&&this.battleGuard)return false;
      const hp=this.battleHP;this.state.flags.combatItems={...items,[kind]:items[kind]-1};
      if(kind==='heal')this.state.flags.combatHP=Math.min(this.battleMaxHP,hp+30);
      if(kind==='guard')this.state.flags.combatGuard=true;
      const result={item:kind,healed:this.battleHP-hp,guardActivated:kind==='guard',remaining:this.state.flags.combatItems[kind],heroHPBefore:hp,heroHP:this.battleHP,heroMaxHP:this.battleMaxHP};
      this.emit('item-use',result);return result;
    }
    get attempted() { return Object.keys(this.state.firstAttempts).length; }
    on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
    emit(type, payload = {}) { for (const fn of this.listeners) fn({ type, ...payload }); }
    see() { if (!this.state.seen.includes(this.chapter.id)) { this.state.seen.push(this.chapter.id); this.emit('seen'); } }
    read() { if (!this.state.read.includes(this.chapter.id)) this.state.read.push(this.chapter.id); this.emit('read'); }
    matchingDraft(id){return this.state.flags.matchingDrafts?.[id]||{};}
    saveMatchingDraft(id,pairs){const q=this.questions.get(id);if(!q?.matching)return;const clean={};for(const p of q.matching.parts)if(q.matching.animals.some(a=>a.id===pairs[p.id]))clean[p.id]=pairs[p.id];this.state.flags.matchingDrafts={...this.state.flags.matchingDrafts,[id]:clean};this.emit('matching-draft');}
    answerMatching(id,pairs){const q=this.questions.get(id);if(!q?.matching)throw new Error('這不是配對題。');const parts=q.matching.parts,allowed=q.matching.animals.map(a=>a.id);if(!parts.every(p=>allowed.includes(pairs?.[p.id]))||new Set(parts.map(p=>pairs[p.id])).size!==parts.length)throw new Error('請先完成四組配對，每種動物各用一次。');this.saveMatchingDraft(id,pairs);const correct=parts.every(p=>pairs[p.id]===p.animal),first=!this.state.firstAttempts[id],result=this.answer(id,correct?q.answer:q.options.find(o=>o.id!==q.answer).id);if(first){this.state.firstAttempts[id].matchingPairs={...pairs};this.emit('matching-record');}return {...result,matching:true,pairs:{...pairs}};}
    answer(id, choice) {
      const q = this.questions.get(id);
      if (!q || q.chapter_id !== this.chapter.id) throw new Error('請依本章題目作答。');
      if (this.state.answered.includes(id)) return { repeated: true, correct: true, xp: 0, questionId:id, shieldBroken:0, shieldsRemaining:this.shields.remaining };
      if(this.battleHP<=0)throw new Error('先從背包使用回神露，恢復生命值後再挑戰。');
      if (this.pending?.id !== id || !['A','B','C','D'].includes(choice)) throw new Error('請依目前任務作答。');
      if(!this.state.read.includes(this.chapter.id))this.state.read.push(this.chapter.id);
      const correct = q.answer === choice;
      const beforeLevel = this.level,beforeHP=this.battleHP,beforeEnemy=this.enemyHP;
      const guarded=!correct&&this.battleGuard,incomingDamage=correct?0:12,damagePrevented=guarded?6:0;
      this.state.attempts[id] = (this.state.attempts[id] || 0) + 1;
      const earnedXP=correct?(this.state.flags.scoringPolicy==='attempt-20-10-0'?[20,10,0][Math.min(2,this.state.attempts[id]-1)]:20):0;
      if(correct&&this.state.flags.scoringPolicy==='attempt-20-10-0')this.state.flags.earnedXP[id]=earnedXP;
      if (!this.state.firstAttempts[id]) this.state.firstAttempts[id] = { choice, correct };
      if (correct) { const hits=this.state.flags.combatHits;if(!hits||typeof hits!=='object'||Array.isArray(hits))this.state.flags.combatHits={};this.state.flags.combatHits[id]=this.battleAttack;this.state.answered.push(id); this.state.focus = Math.min(this.maxFocus, this.state.focus + 1);this.state.coins=Math.min(999,this.state.coins+3); }
      else {this.state.focus = Math.max(0, this.state.focus - 1);this.state.flags.combatHP=Math.max(0,beforeHP-incomingDamage+damagePrevented);if(guarded)this.state.flags.combatGuard=false;}
      let revived=false;if(!correct&&this.battleHP===0&&this.battleRevive){this.state.flags.combatRevive=false;this.state.flags.combatHP=Math.min(50,this.battleMaxHP);revived=true;}
      const result = { correct, xp:earnedXP, points:earnedXP,grade:this.grade,attempt:this.state.attempts[id],coins:correct?3:0,score:this.score, levelUp: this.level > beforeLevel, focus: this.state.focus,damage:correct?beforeEnemy-this.enemyHP:Math.min(beforeHP,incomingDamage-damagePrevented),incomingDamage,guarded,damagePrevented,heroHP:this.battleHP,enemyHP:this.enemyHP,revived,questionId:id,shieldBroken:correct?1:0,shieldsRemaining:this.shields.remaining };
      this.emit('answer', { id, ...result });
      return result;
    }
    claim() {
      if (!this.ready) throw new Error('先完成本章的題目。');
      if (this.claimed) return false;
      const beforeLevel=this.level,bonus=this.claimBonus,hp=this.battleHP;
      this.state.claimed.push(this.chapter.id); if(!this.rewardPaid)this.state.coins += 5;
      if (!this.state.equipped) this.state.equipped = this.chapter.id;
      this.state.focus = this.maxFocus;
      this.state.flags.combatHP=Math.min(this.battleMaxHP,hp+20);
      this.emit('claim',{xp:bonus,score:this.score,levelUp:this.level>beforeLevel}); return true;
    }
    advance() {
      if (!this.claimed) throw new Error('請先向角色交回本章故事書頁。');
      if(this.freeSelection&&this.state.claimed.length<this.content.chapters.length){const next=this.content.chapters.find(c=>!this.state.claimed.includes(c.id));this.selectChapter(next.id);return;}
      if (this.state.chapter === this.content.chapters.length - 1) { this.state.finished = true; this.emit('ending'); return; }
      this.state.chapter++;this.state.position = null;const current=new Set(this.chapter.q);this.state.answered.push(...this.state.bankedAnswers.filter(id=>current.has(id)));this.state.bankedAnswers=this.state.bankedAnswers.filter(id=>!current.has(id));this.emit('chapter');
    }
    collect(key) {
      // Keep old saves readable; map pickups are retired and grant no new coins.
      return false;
    }
    equip(id) { if (!this.rewardIds.includes(id)) return;const hp=this.battleHP; this.state.equipped = this.state.equipped === id ? null : id; this.state.focus = Math.min(this.maxFocus, this.state.focus);this.state.flags.combatHP=Math.min(this.battleMaxHP,hp); this.emit('equip'); }
    startStory(){if(this.state.prologueComplete)return;this.state.prologueComplete=true;this.emit('prologue');}
    tea() { if (this.state.coins < 3 || this.state.focus >= this.maxFocus) return false; this.state.coins -= 3; this.state.focus = Math.min(this.maxFocus, this.state.focus + 3); this.emit('tea'); return true; }
    flag(key) { this.state.flags[this.chapter.id + ':' + key] = true; this.emit('flag'); }
    snapshot() { return JSON.parse(JSON.stringify(this.state)); }
    text(value, playerPronouns = false) { let s = String(value).replaceAll('{name}', this.state.profile.name).replaceAll('{subject}', this.state.profile.gender === 'male' ? '他' : '她').replaceAll('夢蝶', this.state.profile.name); if (playerPronouns) s = s.replaceAll('她', this.state.profile.gender === 'male' ? '他' : '她'); return s; }
  }
  const api = { Adventure, profile, SAVE_VERSION, freeSelectionCode, examName, passageSource, questionSource, questionMarkup, battlePassage };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.GameRules = api;
})(globalThis);
