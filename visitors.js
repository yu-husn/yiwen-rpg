(function(root){
  'use strict';
  const doc=root.document;if(!doc)return;
  const number=doc.getElementById('visitor-number'),note=doc.getElementById('visitor-game-views');if(!number||!note)return;
  if(!/^https?:$/.test(root.location.protocol)){number.textContent='—';note.textContent='離線版不計數';return;}
  // The provider shares site_uv across a hostname. Never label it as this game's unique students.
  const host=doc.createElement('span');host.hidden=true;host.setAttribute('aria-hidden','true');host.innerHTML='<span id="vercount_value_site_uv"></span><span id="vercount_value_page_pv"></span>';doc.body.append(host);
  const format=n=>new Intl.NumberFormat('zh-TW').format(n);
  let finished=false;
  function update(){const uv=doc.getElementById('vercount_value_site_uv').textContent,pv=doc.getElementById('vercount_value_page_pv').textContent;if(!/^\d+$/.test(uv))return;number.textContent=format(Number(uv));note.textContent='全站訪客 · 本頁 '+(/^\d+$/.test(pv)?format(Number(pv)):'—')+' 次';finished=true;}
  const observer=new MutationObserver(update);observer.observe(host,{subtree:true,childList:true,characterData:true});
  const script=doc.createElement('script');script.src='https://events.vercount.one/js';script.async=true;script.referrerPolicy='strict-origin-when-cross-origin';
  const unavailable=()=>{if(!finished){number.textContent='—';note.textContent='統計暫時無法連線';}};
  script.onerror=unavailable;doc.head.append(script);setTimeout(unavailable,9000);setTimeout(()=>observer.disconnect(),20000);
})(globalThis);
