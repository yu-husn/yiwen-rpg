(function(root){
  'use strict';
  const palettes={
    C04:{sky:0xd8decd,ground:0xd4d0ad,edge:0xe7dcc0,ink:0x465b4a,leaf:0x748b67,roof:0x728275},
    C08:{sky:0xd6d8c9,ground:0xcfc7a4,edge:0xeadbc0,ink:0x4b5b4c,leaf:0x778867,roof:0x6d7b70},
    C09:{sky:0x4b5865,ground:0xc7c7b5,edge:0xe8dbc3,ink:0x465362,leaf:0x778d83,roof:0x526974}
  };
  class PaperDiorama{
    constructor(encounter){this.e=encounter;this.T=root.THREE;this.p=palettes[encounter.o.chapter.id];this.materials=new Map();this.geometries=new Map();this.texture=this.paperTexture();this.e.scene.userData.paperDiorama={style:'layered-paper-v1',chapter:encounter.o.chapter.id};}
    paperTexture(){
      const T=this.T,c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d'),im=ctx.createImageData(256,256);let seed=14731;
      const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
      for(let i=0;i<im.data.length;i+=4){const v=235+Math.floor(random()*20);im.data[i]=v;im.data[i+1]=v;im.data[i+2]=v-2;im.data[i+3]=255;}ctx.putImageData(im,0,0);ctx.strokeStyle='rgba(120,105,81,.055)';ctx.lineWidth=.45;
      for(let i=0;i<230;i++){const x=random()*256,y=random()*256;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+random()*6+1,y+random()*2-1);ctx.stroke();}
      const texture=new T.CanvasTexture(c);texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;return texture;
    }
    material(color,edge=false){const key=color+':'+edge;if(!this.materials.has(key))this.materials.set(key,new this.T.MeshStandardMaterial({color,map:this.texture,bumpMap:this.texture,bumpScale:edge?.014:.025,roughness:.97,metalness:0,side:this.T.DoubleSide}));return this.materials.get(key);}
    geometry(key,make){if(!this.geometries.has(key))this.geometries.set(key,make());return this.geometries.get(key);}
    shape(points){const s=new this.T.Shape();points.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return s;}
    extrude(shape,depth=.08){return new this.T.ExtrudeGeometry(shape,{depth,steps:1,bevelEnabled:false,curveSegments:10});}
    mesh(geometry,color,x=0,y=0,z=0,parent=this.e.scene,edgeColor=this.p.edge){const max=Math.max(0,...geometry.groups.map(g=>g.materialIndex)),materials=max>1?this.material(color):[this.material(color),this.material(edgeColor,true)],m=new this.T.Mesh(geometry,materials);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
    box(color,x,y,z,w,h,d,parent=this.e.scene){return this.slab(color,x,y,z,w,h,d,parent);}
    slab(color,x,y,z,w,h,d,parent=this.e.scene){const m=this.mesh(this.geometry('box',()=>new this.T.BoxGeometry(1,1,1)),color,x,y,z,parent);m.scale.set(w,h,d);return m;}
    leafGeometry(){return this.geometry('leaf',()=>{const s=new this.T.Shape();s.moveTo(0,-1);s.bezierCurveTo(.8,-.4,.7,.5,0,1);s.bezierCurveTo(-.7,.5,-.8,-.4,0,-1);const g=this.extrude(s,.10);g.rotateX(-Math.PI/2);return g;});}
    crownGeometry(){return this.geometry('crown',()=>{const s=new this.T.Shape();for(let i=0;i<=32;i++){const a=i/32*Math.PI*2,r=.9+Math.sin(a*5)*.1,x=Math.cos(a)*r,y=Math.sin(a)*r*.8;i?s.lineTo(x,y):s.moveTo(x,y);}s.closePath();return this.extrude(s,.18);});}
    trunkGeometry(){return this.geometry('trunk',()=>this.extrude(this.shape([[-.21,-.5],[.19,-.5],[.10,.5],[-.11,.5]]),.16));}
    base(){
      const T=this.T,s=new T.Shape();for(let i=0;i<=64;i++){const a=i/64*Math.PI*2,r=1+Math.sin(a*5)*.013+Math.cos(a*9)*.009;i?s.lineTo(Math.cos(a)*r,Math.sin(a)*r):s.moveTo(Math.cos(a)*r,Math.sin(a)*r);}s.closePath();const g=this.extrude(s,.145);let top;
      const group=new T.Group();group.name='層疊紙頁地臺';this.e.scene.add(group);
      for(let i=0;i<10;i++){const m=this.mesh(g,i===9?this.p.ground:i%2?0xd6c5a3:0xf0e3c9,0,-1.45+i*.145,0,group);m.rotation.x=-Math.PI/2;m.scale.set(17.7-i*.08,17.7-i*.08,1);top=m;}
      this.mountains();this.e.scene.userData.paperDiorama.baseLayers=10;return top;
    }
    mountains(){
      const T=this.T,group=new T.Group();group.name='遠近紙雕山屏';this.e.scene.add(group);
      for(let layer=0;layer<3;layer++){const points=[[-18,-.5]];for(let i=0;i<=14;i++)points.push([-18+i*36/14,3+layer*.75+Math.sin(i*1.7+layer)*1.15+(i%3)*1.15]);points.push([18,-.5]);const color=new T.Color(this.p.ink).lerp(new T.Color(this.p.edge),.35+layer*.16);this.mesh(this.extrude(this.shape(points),.13),color.getHex(),0,-.15,-17.4-layer*.7,group);}
    }
    pathTile(x,z,index){const g=this.geometry('path-tile',()=>this.extrude(this.shape([[-.64,-.35],[-.36,-.5],[.48,-.39],[.66,.13],[.34,.43],[-.45,.4]]),.025));for(let j=0;j<2;j++){const m=this.mesh(g,j?0xe8ddbe:0xb4ac8f,x,.012+j*.024,z);m.rotation.x=-Math.PI/2;m.rotation.z=index*.15;m.scale.setScalar(1-j*.08);}}
    tree(x,z,scale=1,glow=false){
      const T=this.T,g=new T.Group();g.name=glow?'黑理迷穀紙樹':'層疊紙葉樹';g.position.set(x,0,z);g.scale.setScalar(scale);this.e.scene.add(g);this.e.blockers.push({x,z,r:scale*.4});
      const trunk=this.mesh(this.trunkGeometry(),glow?0x4d5143:0x80715a,0,1.3,0,g);trunk.scale.set(1,2.6,1);
      for(let i=0;i<4;i++){const a=i*Math.PI/2+.4,branch=this.slab(glow?0x565a49:0x85755d,Math.cos(a)*.28,1.9,Math.sin(a)*.28,.10,1.2,.09,g);branch.rotation.z=Math.cos(a)*-.55;branch.rotation.x=Math.sin(a)*.55;}
      const crowns=[],leaves=[];for(let j=0;j<3;j++)for(let i=0;i<3;i++)crowns.push({x:(i-1)*.64,y:2.5+(i%2)*.45+j*.10,z:-.24+j*.26,sx:.95-j*.08,sy:1.15-j*.09,sz:1,ry:(i-1)*.24,color:glow?[0x929d70,0xabb17b,0xbac08b][j]:[this.p.leaf,0x8da17d,0xa5b291][j]});
      for(let i=0;i<12;i++){const a=i*2.399;leaves.push({x:Math.cos(a)*.94,y:2.5+(i%4)*.24,z:Math.sin(a)*.64,sx:.20,sy:.75,sz:.33,rz:a,rx:.4,color:glow?0xc3bd80:0x9fae86});}
      this.e.forestBatch('層疊紙樹冠',this.crownGeometry(),{color:0xffffff},crowns,g);this.e.forestBatch('紙樹葉片',this.leafGeometry(),{color:0xffffff},leaves,g);
      if(glow){for(let i=0;i<7;i++)this.flower(g,Math.cos(i*2.4)*.9,2.5+(i%3)*.28,Math.sin(i*2.4)*.55,0xeedc9c,.19);const light=new T.PointLight(0xffdba1,.65,4);light.position.set(0,2.8,.4);g.add(light);}
      return g;
    }
    rock(x,z,scale=1){
      const g=new this.T.Group();g.name='疊片紙岩';g.position.set(x,0,z);this.e.scene.add(g);const geometry=this.geometry('rock-layer',()=>this.extrude(this.shape([[-1,0],[-.88,.45],[-.48,.78],[.13,.9],[.74,.56],[1,.15],[.83,0]]),.18));
      for(let i=0;i<4;i++){const m=this.mesh(geometry,[this.p.ink,0x8e9981,0xafb59b,0xd3d0b0][i],0,i*.09,-i*.15,g);m.scale.set(scale*(1-i*.09),scale*(1-i*.1),scale);m.rotation.y=.2;}
      this.e.blockers.push({x,z,r:scale*.65});return g;
    }
    flower(parent,x,y,z,color,size){const T=this.T,s=this.geometry('flower',()=>{const shape=new T.Shape();for(let i=0;i<=40;i++){const a=i/40*Math.PI*2,r=.75+Math.cos(a*5)*.24;i?shape.lineTo(Math.cos(a)*r,Math.sin(a)*r):shape.moveTo(Math.cos(a)*r,Math.sin(a)*r);}shape.closePath();return this.extrude(shape,.07);});const m=this.mesh(s,color,x,y,z,parent);m.scale.setScalar(size);m.rotation.x=-.25;const center=this.mesh(this.geometry('flower-center',()=>new T.CylinderGeometry(.19,.19,.08,12)),0xe9d8a4,x,y,z+.045,parent);center.rotation.x=Math.PI/2;center.scale.setScalar(size);return m;}
    flowerPatch(x,z,zhuyu=false){const T=this.T,g=new T.Group(),leaves=[];g.name=zhuyu?'祝餘・韭葉青華':'紙雕野草';g.position.set(x,0,z);this.e.scene.add(g);for(let i=0;i<9;i++){const a=i*2.399,r=.16+(i%3)*.14;for(let j=0;j<3;j++)leaves.push({x:Math.cos(a)*r,y:.32,z:Math.sin(a)*r,sx:.07,sy:.6,sz:.45+j*.08,rx:Math.PI/2,rz:(j-1)*.24,color:[0x7c956d,0x95a57a,0x687f60][j]});if(zhuyu)this.flower(g,Math.cos(a)*r,.75+(i%3)*.07,Math.sin(a)*r,0x7fa9af,.12);}this.e.forestBatch('韭形紙草葉',this.leafGeometry(),{color:0xffffff},leaves,g);return g;}
    lantern(x,z){const T=this.T,g=new T.Group();g.name='折紙燈籠';g.position.set(x,0,z);this.e.scene.add(g);this.slab(0x877252,0,1.4,0,.11,2.8,.11,g);const body=this.mesh(this.geometry('lantern',()=>this.extrude(this.shape([[-.27,-.3],[-.36,0],[-.25,.34],[.25,.34],[.36,0],[.27,-.3]]),.28)),0xf0ddb3,0,2.7,-.14,g);body.material[0]=body.material[0].clone();body.material[0].emissive.setHex(0x6d4818);body.material[0].emissiveIntensity=.24;for(const yy of [2.35,3.08])this.slab(0x8d7953,0,yy,0,.8,.07,.54,g);for(const xx of [-.18,0,.18])this.slab(0xc1a66e,xx,2.7,.15,.018,.54,.02,g);return g;}
    cave(){
      const T=this.T,g=new T.Group();g.name='庸嶺・多層切紙蛇穴';this.e.scene.add(g);
      const outer=this.shape([[-5.4,-.35],[-5.5,1.6],[-4.8,3.3],[-4.0,5.4],[-2.7,6.5],[-.9,7.0],[1.1,6.7],[3.2,5.8],[4.5,4.2],[5.4,2.1],[5.4,-.35]]),hole=new T.Path();hole.moveTo(-3.6,-.15);hole.lineTo(3.6,-.15);hole.lineTo(3.55,1.6);hole.bezierCurveTo(3.5,3.3,2.2,5.2,.15,5.5);hole.bezierCurveTo(-2.0,5.2,-3.4,3.5,-3.6,1.5);hole.closePath();outer.holes.push(hole);const geometry=this.extrude(outer,.20);
      const colors=[0x52645a,0x6d7c6a,0x8b967d,0xa6ad8f,0xc1c1a2,0xd5cfb0];
      for(let i=0;i<6;i++){const m=this.mesh(geometry,colors[i],0,-.04,-9.6+i*.31,g);m.scale.set(1+i*.025,1+i*.009,1);}
      this.slab(0x243d3a,0,2.6,-9.9,8,5.4,.08,g);for(const [x,z,s] of [[-7,-8,2.1],[7,-8,2.0],[-9,-10,2.6],[9,-10,2.4]])this.rock(x,z,s);
      for(let i=0;i<14;i++)this.flowerPatch((i%2?-1:1)*(5.9+(i%3)*.45),-7.3+Math.floor(i/2)*.75,false);
      this.e.blockers.push({x:-5.3,z:-8,r:.8},{x:5.3,z:-8,r:.8});this.e.scene.userData.paperDiorama.caveLayers=6;
    }
    pavilion(x,z){
      const T=this.T,g=new T.Group(),royal=x===0&&z===-9;g.name=royal?'鬼王紙雕宮殿':'鬼國紙雕街屋';g.position.set(x,0,z);if(royal)g.scale.set(1.35,1.14,1.05);this.e.scene.add(g);
      for(let i=0;i<4;i++)this.slab(i%2?0xe4d8ba:0xc3b697,0,.055+i*.075,.1,5.1-i*.17,.10,4.3-i*.13,g);
      const post=0x85745f;for(const a of [-1,1])for(const b of [-1,1])this.slab(post,a*1.95,1.9,b*1.5,.15,3.1,.15,g);
      this.slab(0xe1d7bc,0,1.9,-1.64,3.7,2.8,.13,g);this.slab(0x606c65,0,1.9,-1.55,2.9,1.5,.045,g);
      const lattice=[];for(let i=-4;i<=4;i++)lattice.push({x:i*.32,y:1.9,z:-1.50,sx:.045,sy:1.5,sz:.045});for(let i=0;i<5;i++)lattice.push({x:0,y:1.24+i*.33,z:-1.49,sx:2.95,sy:.035,sz:.04});this.e.forestBatch('雕花紙窗格',this.geometry('box',()=>new T.BoxGeometry(1,1,1)),{color:0xc8b78c},lattice,g);
      for(const yy of [.5,3.2])this.slab(post,0,yy,1.5,4.2,.12,.15,g);
      const roofShape=this.shape([[-2.95,.28],[-2.5,.06],[0,1.08],[2.5,.06],[2.95,.28],[2.55,-.12],[0,.83],[-2.55,-.12]]),depth=royal?2.25:3.8,roof=this.extrude(roofShape,depth);
      for(let i=0;i<5;i++)this.mesh(roof,i%2?0xacae8a:this.p.roof,0,3.35+i*.065,royal?-2.3:-1.9,g);
      for(const xx of [-2.4,2.4]){this.slab(0xd2bd82,xx,3.45,.2,.22,.06,royal?1.7:3.9,g);}
      this.slab(0xd6c599,0,4.47,royal?-1.1:0,.16,.12,royal?2.6:4.2,g);
      if(!royal)this.e.blockers.push({x,z,r:2.15});return g;
    }
    town(){
      const T=this.T,g=new T.Group();g.name='鬼國・街巷與紙雕城門';this.e.scene.add(g);
      for(const side of [-1,1])for(let i=0;i<3;i++){const x=side*(7+i*2.35);this.slab(0xc8c9b5,x,1.0,-13,2.25,2,.25,g);this.slab(this.p.roof,x,2.07,-13,2.38,.14,.54,g);for(let k=0;k<3;k++)this.slab(0xe3dbbf,x-.74+k*.72,2.35,-13,.36,.46,.32,g);}
      const street=[];for(let i=0;i<22;i++)street.push({x:Math.sin(i*.42)*.3,y:.025,z:11-i*.95,sx:1,sy:1,sz:1,rx:-Math.PI/2,color:i%2?0xdad4b8:0xb8bfae});this.e.forestBatch('紙街石板',this.geometry('street',()=>this.extrude(this.shape([[-.88,-.58],[.83,-.58],[.9,.52],[-.85,.58]]),.025)),{color:0xffffff},street,g);
      this.e.scene.userData.paperDiorama.architecture='layered-eaves-lattice-street';
    }
    sea(){const T=this.T,g=new T.Group();g.name='西海・層疊海灣';this.e.scene.add(g);for(let i=0;i<3;i++){const s=this.shape([[-16.8,-7],[-14.7,-10],[-12.5,-8],[-12.6,-3],[-11.9,1],[-13.8,5],[-15.8,4],[-16.8,0]]),m=this.mesh(this.extrude(s,.025),[0x7b9b9a,0x97b3aa,0xb6c8bb][i],i*.12,.02+i*.027,0,g);m.rotation.x=-Math.PI/2;m.scale.setScalar(1-i*.035);}return g;}
    finish(){this.e.renderer.shadowMap.autoUpdate=false;this.e.renderer.shadowMap.needsUpdate=true;}
  }
  PaperDiorama.palettes=palettes;root.PaperDiorama=PaperDiorama;
})(globalThis);
