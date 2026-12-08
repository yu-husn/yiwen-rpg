(function(root){
  'use strict';
  const rad=d=>d*Math.PI/180;
  const point=(cx,cy,r,a)=>({x:cx+r*Math.cos(rad(a)),y:cy+r*Math.sin(rad(a))});
  const xy=p=>p.x.toFixed(2)+' '+p.y.toFixed(2);
  function centerline(cx,cy,r,start,end){return 'M'+xy(point(cx,cy,r,start))+' A'+r+' '+r+' 0 '+(end-start>180?1:0)+' 1 '+xy(point(cx,cy,r,end));}
  function ribbon(cx,cy,r,start,end,width,steps=96){
    const outer=[],inner=[];
    for(let i=0;i<=steps;i++){
      const t=i/steps,a=start+(end-start)*t,w=width*Math.pow(Math.sin(Math.PI*t),.84);
      outer.push(point(cx,cy,r+w/2,a));inner.push(point(cx,cy,r-w/2,a));
    }
    return 'M'+outer.map(xy).join(' L')+' L'+inner.reverse().map(xy).join(' L')+' Z';
  }
  function geometry(finisher=false,power=20){
    const cx=440,cy=280,r=215,start=-116,end=68,width=(finisher?29:22)+Math.max(0,Math.min(5,Number(power)-20))*.6;
    return {cx,cy,r,start,end,width,centerline:centerline(cx,cy,r,start,end),ribbon:ribbon(cx,cy,r,start,end,width),echo:ribbon(cx,cy,r+12,start+7,end-5,3.1),rim:centerline(cx,cy,r+width*.37,start+7,end-7)};
  }
  const palette={blade:['#bd8138','#f1c97d','#fff2bd'],tide:['#3f9aac','#9ae3eb','#e2fffb'],gold:['#b18a3c','#f0d598','#fff4cb'],leaf:['#6e9260','#c9e2a9','#f5ffe0'],silver:['#7b9ebb','#d1eaff','#f3fbff'],ghost:['#8175b8','#c8c0f0','#faf0ff'],ember:['#b45f45','#f0ab7e','#fff0c7']};
  function crescent({key='guardian',element='gold',correct=true,finisher=false,power=20}={}){
    const type=correct?'blade':element,g=geometry(finisher,correct?power:20),colors=palette[type]||palette.gold,id='crescent-'+String(key).replace(/[^a-z0-9_-]/gi,'')+'-'+(correct?'hero':'foe');
    const sparks=Array.from({length:9},(_,i)=>{
      const a=g.start+19+i*11,p=point(g.cx,g.cy,g.r+7+(i%3)*6,a),glint=i===2||i===5||i===7;
      return `<g transform="translate(${p.x.toFixed(2)} ${p.y.toFixed(2)})"><${glint?'path':'circle'} class="crescent-${glint?'glint':'mote'}" ${glint?'d="M0 -7 L1.1 -1.2 L5 0 L1 1.2 L0 7 L-1 1.2 L-5 0 L-1.1 -1.2 Z"':'r="'+(i%2?1.1:1.7)+'"'} style="--spark-delay:${(0.66+i*.018).toFixed(3)}s;--spark-x:${(Math.cos(rad(a))*13).toFixed(2)}px;--spark-y:${(Math.sin(rad(a))*11).toFixed(2)}px"/></g>`;
    }).join('');
    return `<svg class="battle-crescent crescent-${type}${correct?'':' crescent-return'}${finisher?' crescent-finisher':''}" viewBox="0 0 1000 500" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><defs><linearGradient id="${id}-light" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="${colors[0]}" stop-opacity="0"/><stop offset=".16" stop-color="${colors[1]}" stop-opacity=".42"/><stop offset=".43" stop-color="${colors[2]}"/><stop offset=".64" stop-color="#fffdf2"/><stop offset=".82" stop-color="${colors[1]}" stop-opacity=".86"/><stop offset="1" stop-color="${colors[2]}" stop-opacity="0"/></linearGradient><filter id="${id}-aura" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="7"/></filter><filter id="${id}-bloom" x="-10%" y="-20%" width="120%" height="140%"><feGaussianBlur stdDeviation="1.5"/></filter><mask id="${id}-reveal" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="500"><path class="crescent-reveal" d="${g.centerline}" pathLength="1" fill="none" stroke="#fff" stroke-width="86" stroke-linecap="round"/></mask></defs><g class="crescent-body" mask="url(#${id}-reveal)"><path class="crescent-aura" d="${g.ribbon}" fill="url(#${id}-light)" filter="url(#${id}-aura)"/><path class="crescent-bloom" d="${g.ribbon}" fill="url(#${id}-light)" filter="url(#${id}-bloom)"/><path class="crescent-ribbon" d="${g.ribbon}" fill="url(#${id}-light)"/><path class="crescent-echo" d="${g.echo}" fill="url(#${id}-light)"/><path class="crescent-rim" d="${g.rim}" fill="none" stroke="url(#${id}-light)"/><path class="crescent-core" d="${g.centerline}" fill="none" stroke="#fffced"/></g><g class="crescent-sparks" fill="${colors[2]}">${sparks}</g></svg>`;
  }
  function breathFront(key){
    const id='breath-front-'+String(key).replace(/[^a-z0-9_-]/gi,''),d=ribbon(192,75,66,110,250,10.5),rim=centerline(192,75,67,117,243);
    return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#aee8ee" stop-opacity="0"/><stop offset=".27" stop-color="#d3f4f0"/><stop offset=".53" stop-color="#fffdf0"/><stop offset=".78" stop-color="#b8eaf0"/><stop offset="1" stop-color="#aee8ee" stop-opacity="0"/></linearGradient></defs><g class="breath-front"><path style="fill:url(#${id})" class="breath-front-aura" d="${d}" fill="url(#${id})"/><path style="fill:url(#${id})" class="breath-front-ribbon" d="${d}" fill="url(#${id})"/><path class="breath-front-rim" d="${rim}" fill="none" stroke="#edfff8"/></g>`;
  }
  const api={point,ribbon,geometry,crescent,breathFront};
  root.GameCombatVFX=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
