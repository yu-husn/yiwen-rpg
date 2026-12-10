(function(root){
  'use strict';
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const clear=(p,blockers=[],padding=.32)=>Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.hypot(p.x,p.z)<=14.2&&!blockers.some(b=>Math.hypot(p.x-b.x,p.z-b.z)<b.r+padding);
  function segment(a,b,blockers){const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.2));for(let i=1;i<=n;i++)if(!clear({x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n},blockers))return false;return true;}
  function path(start,goal,blockers=[]){
    if(!Number.isFinite(goal.x)||!Number.isFinite(goal.z)||Math.hypot(goal.x,goal.z)>14.2)return [];
    if(segment(start,goal,blockers))return [{x:goal.x,z:goal.z}];
    const step=.65,key=(x,z)=>x+','+z,node=(x,z)=>({x:x*step,z:z*step}),sx=Math.round(start.x/step),sz=Math.round(start.z/step);
    const open=[{x:sx,z:sz,g:0,f:0}],cost=new Map([[key(sx,sz),0]]),parents=new Map();let end=null;
    for(let visits=0;open.length&&visits<2100;visits++){
      open.sort((a,b)=>a.f-b.f);const cur=open.shift(),ck=key(cur.x,cur.z),p=node(cur.x,cur.z);if(cur.g!==cost.get(ck))continue;
      if(Math.hypot(p.x-goal.x,p.z-goal.z)<.8){end=cur;break;}
      for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
        const x=cur.x+dx,z=cur.z+dz,q=node(x,z);if(!clear(q,blockers)||!segment(p,q,blockers))continue;
        const g=cur.g+Math.hypot(dx,dz),k=key(x,z);if(g>=(cost.get(k)??Infinity))continue;
        cost.set(k,g);parents.set(k,cur);open.push({x,z,g,f:g+Math.hypot(q.x-goal.x,q.z-goal.z)/step});
      }
    }
    if(!end)return [];
    const nodes=[];for(let cur=end;cur;cur=parents.get(key(cur.x,cur.z)))nodes.unshift(node(cur.x,cur.z));
    if(segment(nodes.at(-1),goal,blockers))nodes.push({x:goal.x,z:goal.z});
    const result=[];let a=start;for(let i=1;i<nodes.length;){let j=nodes.length-1;while(j>i&&!segment(a,nodes[j],blockers))j--;result.push(nodes[j]);a=nodes[j];i=j+1;}return result;
  }
  function slide(p,x,z,blockers){const target={x:p.x+x,z:p.z+z};if(clear(target,blockers))return target;const axes=Math.abs(x)>Math.abs(z)?[{x:p.x+x,z:p.z},{x:p.x,z:p.z+z}]:[{x:p.x,z:p.z+z},{x:p.x+x,z:p.z}];return axes.find(q=>clear(q,blockers))||{x:p.x,z:p.z};}
  function contact(distance,armed,paused=false){if(paused)return {armed,trigger:false};if(distance>3.4)return {armed:true,trigger:false};return {armed:armed&&distance>1.9,trigger:armed&&distance<=1.9};}
  function pose(raw){if(!raw||!clear(raw,[]))return null;return {x:raw.x,z:raw.z,yaw:Number.isFinite(raw.yaw)?raw.yaw:.28,pitch:clamp(Number.isFinite(raw.pitch)?raw.pitch:.58,.36,1.05),zoom:clamp(Number.isFinite(raw.zoom)?raw.zoom:1,.65,1.35)};}
  const api={clamp,clear,segment,path,slide,contact,pose};root.GameExplore3D=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
