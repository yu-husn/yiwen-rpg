(function(root){
  'use strict';
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const items=Object.freeze([
    Object.freeze({id:'heal',name:'回神露',cost:10,unit:'瓶',description:'使用一瓶回復30生命值，不超過上限。',alt:'回神露：玉綠色立體紙雕藥瓶'}),
    Object.freeze({id:'guard',name:'護心盾',cost:18,unit:'面',description:'使用一面後，下次反擊傷害減半（12→6）；觸發後解除。',alt:'護心盾：帶心紋的立體紙雕盾牌'})
  ]);
  function figure(item){
    const art=root.GAME_SHOP_ART?.assets[item.id];
    if(!art?.data)throw new Error('缺少商店商品圖片：'+item.name);
    return `<figure class="battle-shop-art"><img src="${art.data}" width="${art.width}" height="${art.height}" alt="${esc(item.alt)}"></figure>`;
  }
  function markup(model){
    return '<div class="battle-shop">'+items.map(item=>{
      const count=model.battleItems[item.id],full=count>=model.battleItemLimit;
      const label=full?'背包已滿':model.state.coins<item.cost?'墨幣不足 · '+item.cost+'墨幣':'購買放入背包 · '+item.cost+'墨幣';
      return `<article data-shop-item="${item.id}">${figure(item)}<h3>${item.name}</h3><p class="shop-owned">背包 ${count} / ${model.battleItemLimit} ${item.unit}</p><p>${item.description}</p><button type="button" class="button secondary" data-battle-buy="${item.id}" ${full||model.state.coins<item.cost?'disabled':''}>${label}</button></article>`;
    }).join('')+'</div>';
  }
  function stallMarkup(){
    const art=root.GAME_MAP_ART?.props?.shop;
    return art?.data?`<figure class="travel-shop-banner"><img src="${art.data}" alt="紙雕旅途商店，攤位上擺著回神露與護心盾"><figcaption><strong>歸途補給站</strong><span>備好回神露與護心盾，再踏入下一片異境。</span></figcaption></figure>`:'';
  }
  function inventoryMarkup(model){
    return `<section class="battle-supplies" aria-label="旅途道具"><h3>旅途道具</h3><p class="supply-vitals">生命值 ${model.battleHP} / ${model.battleMaxHP}${model.battleGuard?' · 護心盾防護已啟動':''}</p><p class="supply-tip">購買後先收進背包；點選使用才會消耗。${model.battleGuard?'下一次反擊傷害減半，答對不消耗防護。':''}</p><div class="battle-item-grid">${items.map(item=>{
      const count=model.battleItems[item.id],blocked=item.id==='heal'?model.battleHP>=model.battleMaxHP:model.battleGuard;
      const label=count<1?'尚未持有':blocked?(item.id==='heal'?'生命值已滿':'防護已啟動'):'使用一'+item.unit;
      return `<article data-bag-item="${item.id}">${figure(item)}<div class="battle-item-info"><h4>${item.name}<span>× ${count}</span></h4><p>${item.description}</p></div><button type="button" class="button secondary" data-battle-use="${item.id}" ${count<1||blocked?'disabled':''}>${label}</button></article>`;
    }).join('')}</div></section>`;
  }
  function useMessage(result){return result.item==='heal'?`使用回神露 · 回復${result.healed}生命值`:'護心盾已啟動 · 下次反擊傷害減半';}
  root.GameShop={items,markup,stallMarkup,inventoryMarkup,useMessage};
  if(typeof module!=='undefined'&&module.exports)module.exports=root.GameShop;
})(globalThis);
