(function (root) {
  'use strict';
  const SAVE_VERSION = 7;
  const SCORING_POLICY = 'attempt-20-10-0';
  const ITEM_LIMIT = 9;
  const record=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
  const xpForAttempt=n=>Number.isSafeInteger(n)&&n>0?(n===1?20:n===2?10:0):0;
  function matchingPairs(q,value,partial=false){
    if(!q?.matching||!record(value))throw new Error('請先完成四組配對，每種動物各用一次。');
    const ids=q.matching.parts.map(p=>p.id),allowed=q.matching.animals.map(a=>a.id),keys=Object.keys(value);
    if(keys.some(id=>!ids.includes(id))||keys.some(id=>!allowed.includes(value[id]))||(!partial&&(keys.length!==ids.length||new Set(Object.values(value)).size!==ids.length)))throw new Error('請先完成四組配對，每種動物各用一次。');
    return Object.fromEntries(ids.filter(id=>Object.hasOwn(value,id)).map(id=>[id,value[id]]));
  }
  const matchingCorrect=(q,pairs)=>q.matching.parts.every(p=>pairs[p.id]===p.animal);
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
    if(!record(input)||typeof input.name!=='string')throw new Error('請輸入1～12個字的名字。');
    const name = input.name.trim();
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
        coins: 5, focus: 5, equipped: null, flags: {scoringPolicy:SCORING_POLICY,earnedXP:{}}, finished: false, position: null,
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
      return {...JSON.parse(JSON.stringify(raw)),version:6,edition:EDITION,profile:profile(raw.profile),chapter,
        answered:all.filter(id=>available.has(id)),bankedAnswers:all.filter(id=>!available.has(id)),
        attempts:convertRecords(raw.attempts),firstAttempts:convertRecords(raw.firstAttempts),
        claimed:chapters.slice(0,chapter).filter(c=>paid.includes(c.id)&&c.q.every(id=>all.includes(id))).map(c=>c.id),
        legacyRewards:paid.filter(id=>rewardIds.includes(id)),prologueComplete:!!raw.prologueComplete||raw.claimed.includes('C01')||raw.chapter>0,
        read:raw.read.filter(id=>rewardIds.includes(id)),seen:raw.seen.filter(id=>rewardIds.includes(id)),
        equipped:raw.equipped==='C01'?'P00':raw.equipped,finished:false,position:null,
        migration:{from_version:raw.version,retained_questions:all.length,new_questions:this.content.questions.length-Object.keys(map).length,points_per_question:this.content.rpg_rules.scoring.points_per_question,unlocked_chapters:legacy.chapters.slice(0,raw.chapter+1).map(c=>c.id).filter(id=>rewardIds.includes(id)),note:'只轉入題幹、選項與答案相同的紀錄；按已完成題目及已收回故事書頁換算1000 XP（經驗值），保留首答對錯。新增題目須完成，信物補分只領一次；舊版墨幣與道具不重複發放。'}};
    }
    validate(raw) {
      if(!record(raw)||![6,SAVE_VERSION].includes(raw.version)||raw.edition!==EDITION)throw new Error('這不是目前題庫的有效存檔。');
      const serialized=JSON.stringify(raw);if(serialized.length>1000000)throw new Error('存檔檔案過大。');
      const source=JSON.parse(serialized),legacy=source.version===6,chapters=this.content.chapters,chapterIds=chapters.map(c=>c.id);
      if(!Number.isInteger(source.chapter)||source.chapter<0||source.chapter>=chapters.length)throw new Error('存檔章節無效。');
      if(source.migration!==undefined&&(!record(source.migration)||![2,3,4,5,6].includes(source.migration.from_version)))throw new Error('存檔遷移資料無效。');
      const migrated=legacy||source.migration!==undefined,priorUnlocked=source.migration?.unlocked_chapters;
      if(!legacy&&source.migration!==undefined&&!Array.isArray(priorUnlocked))throw new Error('存檔缺少舊版圖鑑開放紀錄。');
      if(priorUnlocked!==undefined&&(!Array.isArray(priorUnlocked)||priorUnlocked.length>chapters.length||priorUnlocked.some((id,i)=>id!==chapterIds[i])))throw new Error('存檔圖鑑開放紀錄無效。');
      const fromVersion=source.migration?.from_version??(legacy?6:null),retained=new Set(Object.values(this.content.runtime['legacy_v'+fromVersion]?.question_map||{}));
      const carriedChapter=legacy&&fromVersion<6?Math.max(source.chapter,...(Array.isArray(source.legacyRewards)?source.legacyRewards:[]).map(id=>chapterIds.indexOf(id)),...Object.keys(record(source.attempts)?source.attempts:{}).filter(id=>retained.has(id)).map(id=>chapterIds.indexOf(this.questions.get(id)?.chapter_id))):source.chapter;
      const historicalChapters=[...new Set([...(legacy?chapterIds.slice(0,carriedChapter+1):[]),...(priorUnlocked||[])])];
      const list=key=>{const value=source[key];if(!Array.isArray(value)||value.length>this.questions.size*4||value.some(id=>typeof id!=='string'||id.length>80))throw new Error('存檔資料不完整。');return [...new Set(value)];};
      const integer=(value,min,max,message)=>{if(!Number.isSafeInteger(value)||value<min||value>max)throw new Error(message);return value;};
      if(!record(source.flags)||!record(source.attempts)||!record(source.firstAttempts))throw new Error('存檔作答紀錄不完整。');
      const f=source.flags;
      for(const key of ['freeSelection','combatGuard','combatRevive','combatPowerRefunded'])if(Object.hasOwn(f,key)&&typeof f[key]!=='boolean')throw new Error('存檔狀態無效。');
      if(typeof source.prologueComplete!=='boolean'||typeof source.finished!=='boolean')throw new Error('存檔狀態無效。');
      const free=f.freeSelection===true;
      // Rebuild known fields only; imported objects never become the live state directly.
      const s={version:SAVE_VERSION,edition:EDITION,profile:profile(source.profile),chapter:source.chapter,
        answered:list('answered'),bankedAnswers:list('bankedAnswers'),legacyRewards:list('legacyRewards'),
        prologueComplete:source.prologueComplete,attempts:{},firstAttempts:{},read:list('read'),seen:list('seen'),claimed:list('claimed'),collected:[],
        coins:integer(source.coins,0,999,'存檔墨幣數量無效。'),focus:integer(source.focus,0,6,'存檔狀態無效。'),
        equipped:source.equipped,flags:{scoringPolicy:SCORING_POLICY,earnedXP:{}},finished:source.finished,position:null};
      list('collected');
      if(free)s.flags.freeSelection=true;
      if(f.legacyQuestionRewards!==undefined&&(!Array.isArray(f.legacyQuestionRewards)||f.legacyQuestionRewards.length>this.questions.size||f.legacyQuestionRewards.some(id=>!this.questions.has(id))))throw new Error('存檔舊版獎勵紀錄無效。');
      s.flags.legacyQuestionRewards=[...new Set(f.legacyQuestionRewards||[])];
      if([...s.answered,...s.bankedAnswers].some(id=>!this.questions.has(id)))throw new Error('存檔包含不明題目。');
      if(s.bankedAnswers.some(id=>s.answered.includes(id)))throw new Error('暫存題目與主線進度重複。');
      for(const key of ['read','seen','claimed','legacyRewards'])if(s[key].some(id=>!chapterIds.includes(id)))throw new Error('存檔包含不明章節。');
      for(const [id,n] of Object.entries(source.attempts)){
        if(!this.questions.has(id))throw new Error('存檔作答次數無效。');
        s.attempts[id]=integer(n,1,100000,'存檔作答次數無效。');
      }
      for(const [id,a] of Object.entries(source.firstAttempts)){
        const q=this.questions.get(id);
        if(!q||!record(a)||!['A','B','C','D'].includes(a.choice)||typeof a.correct!=='boolean'||a.correct!==(a.choice===q.answer)||!Object.hasOwn(s.attempts,id))throw new Error('存檔首次作答無效。');
        s.firstAttempts[id]={choice:a.choice,correct:a.correct};
        if(Object.hasOwn(a,'matchingPairs')){
          const pairs=matchingPairs(q,a.matchingPairs);
          if(matchingCorrect(q,pairs)!==a.correct)throw new Error('存檔首次配對與判題結果不一致。');
          s.firstAttempts[id].matchingPairs=pairs;
        }
      }
      for(const id of [...s.answered,...s.bankedAnswers,...Object.keys(s.attempts)])if(!Object.hasOwn(s.attempts,id)||!Object.hasOwn(s.firstAttempts,id))throw new Error('存檔缺少作答紀錄。');
      const drafts={},solved={};
      for(const [key,target,partial] of [['matchingDrafts',drafts,true],['matchingResults',solved,false]]){
        if(f[key]!==undefined&&!record(f[key]))throw new Error('存檔配對資料無效。');
        for(const [id,pairs] of Object.entries(f[key]||{}))target[id]=matchingPairs(this.questions.get(id),pairs,partial);
      }
      const replay=[];
      for(const q of this.questions.values())if(q.type==='matching'){
        const done=s.answered.includes(q.id)||s.bankedAnswers.includes(q.id),first=s.firstAttempts[q.id];
        if(legacy&&first&&(!first.matchingPairs||done&&!solved[q.id]&&!drafts[q.id])){
          // Old multiple-choice records cannot stand in for four actual matching pairs.
          replay.push(q.id);s.answered=s.answered.filter(id=>id!==q.id);s.bankedAnswers=s.bankedAnswers.filter(id=>id!==q.id);
          if(done&&!s.flags.legacyQuestionRewards.includes(q.id))s.flags.legacyQuestionRewards.push(q.id);
          delete s.attempts[q.id];delete s.firstAttempts[q.id];delete drafts[q.id];delete solved[q.id];continue;
        }
        if(first&&!first.matchingPairs)throw new Error('存檔缺少首次配對紀錄。');
        if(legacy&&done&&!solved[q.id]&&drafts[q.id])solved[q.id]=matchingPairs(q,drafts[q.id]);
        if(done&&(!solved[q.id]||!matchingCorrect(q,solved[q.id])))throw new Error('存檔缺少四組正確配對。');
        if(solved[q.id]&&!done)throw new Error('存檔配對與完成進度不一致。');
      }
      if(replay.length){
        const affected=Math.min(...replay.map(id=>chapterIds.indexOf(this.questions.get(id).chapter_id)));
        const deferred=s.claimed.filter(id=>free?replay.some(qid=>this.questions.get(qid).chapter_id===id):chapterIds.indexOf(id)>=affected);
        s.legacyRewards=[...new Set([...s.legacyRewards,...deferred])];s.claimed=s.claimed.filter(id=>!deferred.includes(id));s.finished=false;
        if(!free&&s.chapter>affected){s.chapter=affected;s.bankedAnswers=[...new Set([...s.bankedAnswers,...s.answered.filter(id=>chapterIds.indexOf(this.questions.get(id).chapter_id)>affected)])];s.answered=s.answered.filter(id=>chapterIds.indexOf(this.questions.get(id).chapter_id)<=affected);}
      }
      const completed=new Set([...s.answered,...s.bankedAnswers]);
      for(const [id,first] of Object.entries(s.firstAttempts))if(first.correct&&(s.attempts[id]!==1||!completed.has(id))||!first.correct&&completed.has(id)&&s.attempts[id]<2)throw new Error('存檔首答、次數與完成進度不一致。');
      if(!migrated&&(s.bankedAnswers.length||s.legacyRewards.length||s.flags.legacyQuestionRewards.length))throw new Error('存檔缺少舊版遷移紀錄。');
      const replayHistory=new Set([...(Array.isArray(source.migration?.matching_replay)?source.migration.matching_replay:[]),...replay]);
      for(const id of s.legacyRewards){const c=chapters.find(c=>c.id===id);if(c.q.some(qid=>(fromVersion===6||retained.has(qid))&&!completed.has(qid)&&!replayHistory.has(qid)))throw new Error('存檔舊版獎勵與作答進度不一致。');}
      if(!free&&s.legacyRewards.some(id=>!historicalChapters.includes(id)))throw new Error('存檔舊版獎勵超出歷史開放範圍。');
      if(!free&&historicalChapters.slice(0,-1).some(id=>!s.claimed.includes(id)&&!s.legacyRewards.includes(id)))throw new Error('存檔歷史開放範圍與進度不一致。');
      for(let i=0;i<chapters.length;i++){
        const c=chapters[i];if(s.claimed.includes(c.id)&&c.q.some(id=>!s.answered.includes(id)))throw new Error('存檔任務進度不一致。');
        if(!free&&i<s.chapter&&!s.claimed.includes(c.id))throw new Error('存檔缺少前置章節。');
        if(!free&&i>s.chapter&&c.q.some(id=>s.answered.includes(id)))throw new Error('存檔包含未開放的題目。');
        if(!free&&i<=s.chapter&&c.q.some(id=>s.bankedAnswers.includes(id)))throw new Error('暫存題目應已加入目前進度。');
        const pending=c.q.find(id=>!completed.has(id)),gap=c.q.indexOf(pending);
        if(gap>=0){
          // Only records carried from an actual older question map may cross a newly added question.
          for(let j=gap+1;j<c.q.length;j++){const id=c.q[j];if((completed.has(id)||Object.hasOwn(s.attempts,id))&&(!retained.has(id)||c.q.slice(0,j).some(qid=>!completed.has(qid)&&retained.has(qid))))throw new Error('存檔作答順序無效。');}
        }
        if(!free&&i>s.chapter&&c.q.some(id=>Object.hasOwn(s.attempts,id))&&(!migrated||!historicalChapters.includes(c.id)))throw new Error('存檔包含未開放的作答紀錄。');
      }
      if(!legacy&&f.scoringPolicy!==SCORING_POLICY||legacy&&f.scoringPolicy!==undefined&&f.scoringPolicy!==SCORING_POLICY)throw new Error('存檔計分規則無效。');
      if(!legacy&&!record(f.earnedXP)||f.earnedXP!==undefined&&!record(f.earnedXP))throw new Error('存檔經驗值紀錄不完整。');
      for(const [id,xp] of Object.entries(f.earnedXP||{}))if(!this.questions.has(id)||![0,10,20].includes(xp)||!legacy&&!completed.has(id))throw new Error('存檔經驗值無效。');
      for(const id of completed){
        const xp=xpForAttempt(s.attempts[id]);
        if(!legacy&&(!Object.hasOwn(f.earnedXP,id)||f.earnedXP[id]!==xp))throw new Error('存檔經驗值與作答次數不一致。');
        s.flags.earnedXP[id]=xp;
      }
      // No default 20 XP and no currency grants from imported retirement flags.
      if(Object.keys(drafts).length)s.flags.matchingDrafts=drafts;
      if(Object.keys(solved).length)s.flags.matchingResults=solved;
      if(f.combatItems!==undefined&&!record(f.combatItems))throw new Error('存檔道具資料無效。');
      s.flags.combatItems={};for(const kind of ['heal','guard'])s.flags.combatItems[kind]=integer(f.combatItems&&Object.hasOwn(f.combatItems,kind)?f.combatItems[kind]:0,0,ITEM_LIMIT,'存檔道具數量無效。');
      for(const key of ['combatGuard','combatRevive','combatPowerRefunded'])if(Object.hasOwn(f,key))s.flags[key]=f[key];
      const earnedRewards=[...s.claimed,...s.legacyRewards,...(s.prologueComplete?['P00']:[])];
      if(s.equipped!==null&&(typeof s.equipped!=='string'||!earnedRewards.includes(s.equipped)))throw new Error('存檔裝備無效。');
      const xp=[...completed].reduce((n,id)=>n+s.flags.earnedXP[id],0)+chapters.filter(c=>s.claimed.includes(c.id)).reduce((n,c)=>n+100-c.q.length*20,0),maxHP=100+(Math.min(10,1+Math.floor(xp/100))-1)*5+(s.equipped?5:0);
      if(f.combatHP!==undefined){integer(f.combatHP,0,1000,'存檔生命值無效。');s.flags.combatHP=Math.min(maxHP,f.combatHP);}
      if(source.position!==null){if(!record(source.position)||!Number.isFinite(source.position.x)||!Number.isFinite(source.position.y))throw new Error('存檔位置無效。');s.position={x:Math.max(85,Math.min(1040,source.position.x)),y:Math.max(345,Math.min(661,source.position.y))};}
      const filteredList=(key,valid)=>{if(f[key]!==undefined&&(!Array.isArray(f[key])||f[key].length>this.questions.size*4||f[key].some(id=>typeof id!=='string')))throw new Error('存檔圖鑑或收藏資料無效。');return [...new Set(f[key]||[])].filter(valid);};
      s.flags.bookPlaced=filteredList('bookPlaced',id=>chapterIds.includes(id)&&earnedRewards.includes(id));
      s.flags.atlasViewed=filteredList('atlasViewed',()=>true);
      if(s.flags.atlasViewed.some(id=>!(this.content.atlas?.entries||[]).some(e=>e.id===id&&(e.chapter==='P00'?s.prologueComplete:free||historicalChapters.includes(e.chapter)||chapterIds.indexOf(e.chapter)<=s.chapter))))throw new Error('存檔圖鑑紀錄與開放範圍不一致。');
      if(f.exploration3d!==undefined&&!record(f.exploration3d))throw new Error('存檔探索資料無效。');
      for(const [id,p] of Object.entries(f.exploration3d||{})){
        if(!['C04','C08','C09'].includes(id)||!record(p)||!['x','z','yaw','pitch','zoom'].every(key=>Number.isFinite(p[key]))||Math.hypot(p.x,p.z)>14.2)throw new Error('存檔探索位置無效。');
        (s.flags.exploration3d??={})[id]={x:p.x,z:p.z,yaw:p.yaw,pitch:Math.max(.36,Math.min(1.05,p.pitch)),zoom:Math.max(.65,Math.min(1.35,p.zoom))};
      }
      for(const id of chapterIds)if(f[id+':lore']===true)s.flags[id+':lore']=true;
      if(s.finished&&s.claimed.length!==chapters.length)throw new Error('存檔結局與關卡進度不一致。');
      if(legacy||source.migration){
        const old=record(source.migration)?source.migration:{},from=[2,3,4,5,6].includes(old.from_version)?old.from_version:6;
        s.migration={from_version:from,retained_questions:completed.size,new_questions:Math.max(0,this.questions.size-(from===6?this.questions.size:Object.keys(this.content.runtime['legacy_v'+from]?.question_map||{}).length)),points_per_question:20,scoring_recalculated:true,unlocked_chapters:historicalChapters,matching_replay:[...new Set([...(Array.isArray(old.matching_replay)?old.matching_replay.filter(id=>this.questions.get(id)?.type==='matching'):[]),...replay])],note:'保留可還原的進度，依答對次數重新計分；舊版未保留完整配對的題目需重新配對。'};
      }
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
    atlasUnlocked(id){const e=this.content.atlas?.entries.find(e=>e.id===id);if(!e)return false;return e.chapter==='P00'?this.state.prologueComplete:this.freeSelection||this.state.migration?.unlocked_chapters?.includes(e.chapter)||this.content.chapters.findIndex(c=>c.id===e.chapter)<=this.state.chapter;}
    get atlasViewed(){return [...new Set(Array.isArray(this.state.flags.atlasViewed)?this.state.flags.atlasViewed:[])].filter(id=>this.atlasUnlocked(id));}
    viewAtlas(id){if(!this.atlasUnlocked(id)||this.atlasViewed.includes(id))return false;this.state.flags.atlasViewed=[...this.atlasViewed,id];this.emit('atlas-view',{id});return true;}
    get claimBonus() { return 100-this.chapter.q.length*20; }
    enableAttemptScoring(){this.state.flags.earnedXP=Object.fromEntries(this.completedIds.map(id=>[id,xpForAttempt(this.state.attempts[id])]));this.state.flags.scoringPolicy=SCORING_POLICY;}
    questionXP(id){return this.completedIds.includes(id)?xpForAttempt(this.state.attempts[id]):0;}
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
    saveMatchingDraft(id,pairs){const q=this.questions.get(id);if(q?.type!=='matching'||this.completedIds.includes(id))return;const clean=matchingPairs(q,pairs,true);this.state.flags.matchingDrafts={...this.state.flags.matchingDrafts,[id]:clean};this.emit('matching-draft');}
    answerMatching(id,pairs){const q=this.questions.get(id);if(q?.type!=='matching')throw new Error('這不是配對題。');return this.#submitAnswer(id,{pairs:matchingPairs(q,pairs)});}
    answer(id, choice) {
      if(this.questions.get(id)?.type==='matching')throw new Error('這是配對題，請完成四組配對。');
      return this.#submitAnswer(id,{choice});
    }
    #submitAnswer(id,response){
      const q = this.questions.get(id);
      if (!q || q.chapter_id !== this.chapter.id) throw new Error('請依本章題目作答。');
      if (this.state.answered.includes(id)) return { repeated: true, correct: true, xp: 0, questionId:id, shieldBroken:0, shieldsRemaining:this.shields.remaining };
      if(this.battleHP<=0)throw new Error('先從背包使用回神露，恢復生命值後再挑戰。');
      if (this.pending?.id !== id) throw new Error('請依目前任務作答。');
      const pairs=q.type==='matching'?matchingPairs(q,response.pairs):null;
      if(!pairs&&!['A','B','C','D'].includes(response.choice))throw new Error('請依目前任務作答。');
      const correct=pairs?matchingCorrect(q,pairs):q.answer===response.choice;
      const coins=correct&&!this.state.flags.legacyQuestionRewards?.includes(id)?3:0;
      const choice=pairs?(correct?q.answer:q.options.find(o=>o.id!==q.answer).id):response.choice;
      const count=this.state.attempts[id]||0;if(!Number.isSafeInteger(count)||count<0||count>=100000)throw new Error('作答次數無效。');
      if(!this.state.read.includes(this.chapter.id))this.state.read.push(this.chapter.id);
      const beforeLevel = this.level,beforeHP=this.battleHP,beforeEnemy=this.enemyHP;
      const guarded=!correct&&this.battleGuard,incomingDamage=correct?0:12,damagePrevented=guarded?6:0;
      this.state.attempts[id] = count + 1;
      const earnedXP=correct?xpForAttempt(this.state.attempts[id]):0;
      this.state.flags.scoringPolicy=SCORING_POLICY;
      if(!record(this.state.flags.earnedXP))this.state.flags.earnedXP={};
      if(correct)this.state.flags.earnedXP[id]=earnedXP;
      if (!this.state.firstAttempts[id]) this.state.firstAttempts[id] = { choice, correct,...(pairs?{matchingPairs:{...pairs}}:{}) };
      if(pairs){this.state.flags.matchingDrafts={...this.state.flags.matchingDrafts,[id]:{...pairs}};if(correct)this.state.flags.matchingResults={...this.state.flags.matchingResults,[id]:{...pairs}};}
      if (correct) { const hits=this.state.flags.combatHits;if(!hits||typeof hits!=='object'||Array.isArray(hits))this.state.flags.combatHits={};this.state.flags.combatHits[id]=this.battleAttack;this.state.answered.push(id); this.state.focus = Math.min(this.maxFocus, this.state.focus + 1);this.state.coins=Math.min(999,this.state.coins+coins); }
      else {this.state.focus = Math.max(0, this.state.focus - 1);this.state.flags.combatHP=Math.max(0,beforeHP-incomingDamage+damagePrevented);if(guarded)this.state.flags.combatGuard=false;}
      let revived=false;if(!correct&&this.battleHP===0&&this.battleRevive){this.state.flags.combatRevive=false;this.state.flags.combatHP=Math.min(50,this.battleMaxHP);revived=true;}
      const result = { correct, xp:earnedXP, points:earnedXP,grade:this.grade,attempt:this.state.attempts[id],coins,score:this.score, levelUp: this.level > beforeLevel, focus: this.state.focus,damage:correct?beforeEnemy-this.enemyHP:Math.min(beforeHP,incomingDamage-damagePrevented),incomingDamage,guarded,damagePrevented,heroHP:this.battleHP,enemyHP:this.enemyHP,revived,questionId:id,shieldBroken:correct?1:0,shieldsRemaining:this.shields.remaining,...(pairs?{matching:true,pairs:{...pairs}}:{}) };
      this.emit('answer', { id, ...result });
      return result;
    }
    claim() {
      if (!this.ready) throw new Error('先完成本章的題目。');
      if (this.claimed) return false;
      const beforeLevel=this.level,bonus=this.claimBonus,hp=this.battleHP;
      this.state.claimed.push(this.chapter.id); if(!this.rewardPaid)this.state.coins = Math.min(999,this.state.coins+5);
      if (!this.state.equipped) this.state.equipped = this.chapter.id;
      this.state.focus = this.maxFocus;
      this.state.flags.combatHP=Math.min(this.battleMaxHP,hp+20);
      this.emit('claim',{xp:bonus,score:this.score,levelUp:this.level>beforeLevel}); return true;
    }
    advance() {
      if (!this.claimed) throw new Error('請先向角色交回本章故事書頁。');
      if(this.state.claimed.length===this.content.chapters.length){this.state.finished=true;this.emit('ending');return;}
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
