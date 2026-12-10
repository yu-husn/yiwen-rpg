(function(root){
  'use strict';
  // Rendering is disposable. Answers belong to the existing Adventure adapter.
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const readingMarkup=c=>(c.reading.underlined_phrases||[]).reduce((html,phrase)=>html.replace(esc(phrase),`<u style="text-decoration-style:double;text-underline-offset:3px">${esc(phrase)}</u>`),esc(c.reading.text));
  const definitions={
    C04:{name:'招搖山 · 白耳之獸',subtitle:'循著古書的光，走出迷林',color:0x172f39,ground:0x36564b,targets:[['migu','尋找不迷路的樹',-6,-1],['zhuyu','統整補給與行走計畫',6,2]],tasks:['依原文找到能幫你辨路的物品。白耳獸可自由觀察。','再找到祝餘，統整解除飢餓與提升奔走能力的計畫。']},
    C08:{name:'庸嶺 · 李寄斬蛇',subtitle:'讀懂線索，與李寄並肩',color:0xb2c5b4,ground:0x728573,targets:[['liji','閱讀李寄的話',5,3],['bait','協助李寄布置戰術',-3,1],['snake','評析故事寫法',0,-5],['snake','核對大蛇外形',0,-5]],tasks:['與李寄交談，辨認文本中的性別觀念。','完成不計分的制蛇協作，再核對李寄的行動。','回到蛇穴外，評析形象描寫、事件順序與襯托手法。','為大蛇圖鑑核對頭與眼的原文比喻。']},
    C09:{name:'鬼國 · 無形之客',subtitle:'看見與被看見，是兩回事',color:0x253645,ground:0x43545c,targets:[['residents','辨認人物的動作',-5,1],['shaman','調查鬼王的病因',4,-3],['record','記錄這趟異聞',0,8],['shaman','審查改編臺詞',4,-3]],tasks:['觀察居民的反應，辨認文句省略的主語。','走近王座，再請巫者解釋鬼王為何生病。','到歸途書案，思考故事如何交代傳聞來源。','再與巫者交談，審查改編臺詞是否忠於原文。']}
  };
  let active=null;
  class Encounter{
    constructor(opts){
      this.o=opts;this.cfg=definitions[opts.chapter.id];if(!this.cfg)throw Error('此章沒有3D關卡');
      this.done=new Set(opts.completed||[]);this.read=!!opts.read;this.points=[];this.blockers=[];this.keys={};this.joy={x:0,y:0};this.target=null;this.panel=null;this.prevFocus=document.activeElement;this.listeners=[];this.disposed=false;this.t=0;this.yaw=.28;this.distance=20;this.sequence=[];this.migu=false;this.kingIll=false;this.drag=null;this.walking=false;this.last=performance.now();this.resources=[];this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.host=document.createElement('section');this.host.className='s3d paper-diorama stage-'+opts.chapter.id;this.host.setAttribute('aria-label',this.cfg.name);this.host.innerHTML=`<div class="s3d-stage"></div><div class="s3d-objective"><span class="s3d-kicker">${opts.preview?'獨立試玩 · 不寫入主線':'3D異境 · 碰觸神怪進入對戰'}</span><h2>${esc(this.cfg.name)}</h2><p id="s3d-task"></p><span id="s3d-progress"></span></div><nav class="s3d-tools" aria-label="3D場景工具"><button data-tool="read" aria-label="閱讀本章原文">書頁</button><button class="s3d-camera-toggle" data-tool="camera-menu" aria-label="展開視角工具" aria-expanded="false">視角</button><button data-tool="camera" aria-label="重設鏡頭">正視</button><button data-tool="zoom-in" aria-label="拉近鏡頭">＋</button><button data-tool="zoom-out" aria-label="拉遠鏡頭">－</button><button data-tool="help" aria-label="操作說明">操作</button><button data-tool="exit">返回${opts.preview?'封面':'地圖'}</button></nav><div class="s3d-prompt"><span id="s3d-near"></span><div><button id="s3d-run" aria-pressed="false">快走</button><button id="s3d-guide">尋找妖怪</button><button id="s3d-act" class="s3d-primary"></button></div></div><div class="s3d-joystick" aria-label="拖曳搖桿移動" role="group"><span></span></div><div class="s3d-tip">點地面繞路行走 · 拖曳轉動視角 · 滾輪縮放 · Shift快走 · 碰觸神怪開戰</div><div class="s3d-notice" role="status" aria-live="polite"></div><div class="s3d-panel-root" hidden></div>`;
      document.body.append(this.host);document.body.classList.add('in-3d');this.background=['landing','play','modal-root'].map(id=>document.getElementById(id)).filter(Boolean).map(el=>({el,inert:el.inert}));this.background.forEach(({el})=>el.inert=true);
      try{this.initScene();this.build();this.paperWorld?.finish();this.initExploration();this.bind();this.resize();this.updateQuest();this.frame=this.frame.bind(this);this.raf=requestAnimationFrame(this.frame);}catch(e){this.destroy();throw e;}
    }
    el(s){return this.host.querySelector(s);}
    listen(el,name,fn,options){el.addEventListener(name,fn,options);this.listeners.push(()=>el.removeEventListener(name,fn,options));}
    initScene(){
      const T=THREE;this.scene=new T.Scene();const paperTheme=root.PaperDiorama?.palettes[this.o.chapter.id],sky=paperTheme?.sky??this.cfg.color;this.scene.background=new T.Color(sky);this.scene.fog=new T.Fog(sky,38,86);
      this.renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.02;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
      this.renderer.domElement.setAttribute('aria-label','可探索的3D神怪場景');this.el('.s3d-stage').append(this.renderer.domElement);this.camera=new T.PerspectiveCamera(48,1,.1,100);
      this.scene.add(new T.HemisphereLight(0xfff0d6,0x647469,2.1));const sun=new T.DirectionalLight(0xffedcc,2.25);sun.position.set(-9,16,9);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-20;sun.shadow.camera.right=20;sun.shadow.camera.top=20;sun.shadow.camera.bottom=-20;sun.shadow.normalBias=.04;this.scene.add(sun);const fill=new T.DirectionalLight(0xcbdde6,.85);fill.position.set(11,9,-10);this.scene.add(fill);
      if(root.PaperDiorama){this.paperWorld=new root.PaperDiorama(this);this.floor=this.paperWorld.base();}else{
      const floor=this.mesh(new T.CylinderGeometry(17,18,1,64),this.cfg.ground,0,-.57,0);floor.receiveShadow=true;this.floor=floor;
      const lower=this.mesh(new T.CylinderGeometry(18,14,3,12),0x344c48,0,-2.4,0);lower.receiveShadow=true;
      }
      this.marker=new T.Group();const ring=this.mesh(new T.TorusGeometry(.65,.055,6,40),0xf9da83,0,.09,0,this.marker);ring.rotation.x=-Math.PI/2;this.markerGem=this.mesh(new T.OctahedronGeometry(.22),0xffdc8f,0,2.7,0,this.marker);this.markerGem.material.emissive=new T.Color(0xba8b30);this.scene.add(this.marker);
      this.hero=this.person(this.o.profile.gender==='female'?'girl':'boy');this.paperFigure(this.hero,root.GAME_CHARACTER_ASSETS?.[this.o.profile.gender]?.sprite,2.35);this.hero.position.set(0,0,9);this.scene.add(this.hero);
      this.sparkles=[];for(let i=0;i<42;i++){const p=this.mesh(new T.SphereGeometry(.025,4,4),0xe8edbb,Math.sin(i*7.3)*14,.5+(i%7)*.45,Math.cos(i*3.7)*14);p.material.emissive=new T.Color(0xa4bd87);this.sparkles.push(p);}
    }
    mesh(geo,color,x=0,y=0,z=0,parent=this.scene){const m=new THREE.Mesh(geo,this.paperWorld?this.paperWorld.material(color):new THREE.MeshStandardMaterial({color,roughness:.86}));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
    sphere(color,x,y,z,sx=1,sy=1,sz=1,parent=this.scene){const m=this.mesh(new THREE.SphereGeometry(1,16,12),color,x,y,z,parent);m.scale.set(sx,sy,sz);return m;}
    box(color,x,y,z,sx,sy,sz,parent=this.scene){return this.mesh(new THREE.BoxGeometry(sx,sy,sz),color,x,y,z,parent);}
    person(kind){
      const paperId={liji:'liji',king:'ghostKing',shaman:'shaman',resident:'resident'}[kind];if(paperId&&root.GAME_MAP_ART?.creatures[paperId]){const g=new THREE.Group();this.paperCreature(g,paperId,kind==='king'?3.0:kind==='liji'?2.6:2.4);g.userData.kind=kind;return g;}
      const T=THREE,g=new T.Group(),female=kind==='girl',royal=kind==='king',ancient=['liji','king','shaman','resident'].includes(kind),shirt=ancient?(royal?0x6f8792:kind==='liji'?0xb67565:kind==='shaman'?0x9aa88e:0xabb4ac):(female?0xa8d4ed:0x344f6d),hair=ancient?0x293a37:0x111218;
      this.mesh(new T.CylinderGeometry(ancient?.38:.31,ancient?.53:.36,.9,8),shirt,0,.94,0,g);this.sphere(0xf2d5b3,0,1.72,0,.35,.37,.32,g);this.sphere(hair,0,1.85,.035,.38,.27,.35,g);
      if(female){this.box(hair,-.3,1.58,.06,.16,.42,.29,g);this.box(hair,.3,1.58,.06,.16,.42,.29,g);this.mesh(new T.CylinderGeometry(.35,.5,.45,10),0x364b66,0,.54,0,g);}
      for(const side of [-1,1]){this.sphere(0x263936,side*.12,1.74,-.29,.032,.044,.02,g);this.box(0x293e49,side*.19,.25,0,.2,.5,.22,g);this.box(female?0xa8d4ed:0xe2dfd0,side*.19,.05,-.1,.24,.12,.4,g);const arm=this.box(shirt,side*.42,1.02,0,.18,.68,.2,g);arm.rotation.z=side*.12;}
      if(!ancient)this.box(0xc1bfa9,0,1.1,.33,.52,.64,.24,g);
      if(royal){this.mesh(new T.CylinderGeometry(.33,.34,.22,7),0xd6b365,0,2.13,0,g);for(const x of [-.22,0,.22])this.box(0xe6c66b,x,2.3,0,.09,.25,.12,g);}
      if(kind==='liji'){const sword=this.box(0xe2e5d5,.55,1.05,-.3,.06,.9,.1,g);sword.rotation.z=-.3;this.box(0xbba467,.58,.66,-.3,.27,.06,.12,g);}
      g.userData.kind=kind;return g;
    }
    label(text,x,y,z,size=3.5){
      const c=document.createElement('canvas');c.width=512;c.height=112;const ctx=c.getContext('2d');ctx.fillStyle=this.paperWorld?'rgba(250,242,218,.96)':'rgba(24,48,44,.88)';ctx.fillRect(0,8,512,90);ctx.strokeStyle='#d2bf86';ctx.strokeRect(1,9,510,88);ctx.font='700 52px "Microsoft JhengHei",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=this.paperWorld?'#304b40':'#fff1ce';ctx.fillText(text,256,54,480);
      const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,depthTest:false,transparent:true}));sprite.position.set(x,y,z);sprite.scale.set(size,size*112/512,1);this.scene.add(sprite);return sprite;
    }
    point(id,label,x,z,y=2.6){const p={id,label,x,z,sprite:this.label(label,x,y,z)};this.points.push(p);return p;}
    tree(x,z,scale=1,glow=false){
      if(this.paperWorld)return this.paperWorld.tree(x,z,scale,glow);
      const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(scale);this.mesh(new THREE.CylinderGeometry(.16,.27,2.4,7),0x5f6552,0,1.2,0,g);for(let i=0;i<3;i++)this.sphere(glow?0x919f69:0x496e5b,(i-1)*.65,2.6+(i%2)*.6,0,1,1.15,.85,g);this.scene.add(g);this.blockers.push({x,z,r:scale*.4});return g;
    }
    rock(x,z,scale=1){if(this.paperWorld)return this.paperWorld.rock(x,z,scale);const r=this.mesh(new THREE.DodecahedronGeometry(1,0),0x687b70,x,.55*scale,z);r.scale.set(scale,scale*.9,scale*.85);r.rotation.set(.3,x,.1);this.blockers.push({x,z,r:scale*.65});return r;}
    forestBatch(name,geometry,material,items,parent){
      const T=THREE,batch=new T.InstancedMesh(geometry,new T.MeshStandardMaterial(this.paperWorld?{...material,map:this.paperWorld.texture,bumpMap:this.paperWorld.texture,bumpScale:.025,roughness:.94,metalness:.025,side:T.DoubleSide}:material),items.length),pose=new T.Object3D();batch.name=name;
      items.forEach((p,i)=>{pose.position.set(p.x,p.y,p.z);pose.scale.set(p.sx,p.sy,p.sz);pose.rotation.set(p.rx||0,p.ry||0,p.rz||0);pose.updateMatrix();batch.setMatrixAt(i,pose.matrix);if(p.color!==undefined)batch.setColorAt(i,new T.Color(p.color));});
      batch.instanceMatrix.needsUpdate=true;if(batch.instanceColor)batch.instanceColor.needsUpdate=true;batch.castShadow=true;batch.receiveShadow=true;batch.computeBoundingSphere();
      if(/樹冠|樹葉|桂樹葉|紙草葉/.test(name)){
        const time={value:0},strength={value:this.reduced?0:1},leaf=/葉/.test(name);this.windUniforms=this.windUniforms||[];this.windUniforms.push({time,strength});
        batch.material.onBeforeCompile=shader=>{shader.uniforms.paperWindTime=time;shader.uniforms.paperWindStrength=strength;shader.vertexShader='uniform float paperWindTime;\nuniform float paperWindStrength;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>\nvec4 paperWindPosition=instanceMatrix*vec4(transformed,1.0);\nfloat paperWindWave=sin(paperWindTime*1.25+paperWindPosition.x*.37+paperWindPosition.z*.29)+sin(paperWindTime*2.1+paperWindPosition.z*.6)*.28;\nfloat paperWindFlex=${leaf?'(.3+min(1.0,length(transformed.xz)))':'(.6+max(0.0,transformed.y)*.35)'};\ntransformed.x+=paperWindWave*paperWindFlex*${leaf?'.18':'.14'}*paperWindStrength;\ntransformed.z+=cos(paperWindTime*.9+paperWindPosition.x*.32)*paperWindFlex*.06*paperWindStrength;`);};
        batch.material.customProgramCacheKey=()=>leaf?'paper-leaf-wind-v1':'paper-crown-wind-v1';
      }
      parent.add(batch);return batch;
    }
    buildGuiGrove(){
      const T=THREE,g=new T.Group();g.name='招搖山・桂樹林';this.scene.add(g);
      // Keep the central routes to 迷穀 and 祝餘 open; dense groves frame their edges.
      const sites=[[-14,0,.95],[-14,-4,1],[-12,-8,1.05],[-9,-12,1],[-5,-14,.95],[0,-15,1.1],[5,-14,1],[9,-12,1.1],[12,-9,.95],[14,-5,1.05],[15,0,.9],[14,4,1],[12,8,1.05],[10,11,.85],[-11,10,.85],[-13,7,.95],[-14,4,.9],[-10.5,5.8,1],[-11,1,1],[-9,-5,.85],[-6,-8,1],[-2,-10,.85],[3,-9,.9],[7,-8,.95],[10,-5,.85],[11,1,.9],[10,7,.85],[-10,9,.8]];
      const trunks=[],branches=[],crowns=[],leaves=[],leafColors=[0x68876b,0x809774,0x9dad8b,0xabb99a];
      sites.forEach(([x,z,s],i)=>{
        trunks.push({x,y:1.15*s,z,sx:s,sy:2.3*s,sz:s});this.blockers.push({x,z,r:.24*s});
        for(let k=0;k<4;k++){
          const a=k*Math.PI/2+i*.63,cx=Math.cos(a)*.73,cz=Math.sin(a)*.73,cy=2.6+(k%2)*.37;
          branches.push({x:x+cx*.43*s,y:1.92*s,z:z+cz*.43*s,sx:s,sy:1.3*s,sz:s,rz:Math.cos(a)*-.53,rx:Math.sin(a)*.53});
          crowns.push({x:x+cx*s,y:cy*s,z:z+cz*s,sx:1.02*s,sy:.76*s,sz:.98*s,color:leafColors[(i+k)%4],ry:a});
          for(let j=0;j<18;j++){
            const angle=j*2.39996+k,rr=.35+(j%4)*.2;
            leaves.push({x:x+(cx+Math.cos(angle)*rr)*s,y:(cy+Math.sin(j*2.3)*.56)*s,z:z+(cz+Math.sin(angle)*rr)*s,sx:.13*s,sy:.035*s,sz:.34*s,ry:angle,rz:Math.sin(j)*.25,color:leafColors[(i+j+k)%4]});
          }
        }
        crowns.push({x,y:3.35*s,z,sx:.82*s,sy:.68*s,sz:.82*s,color:leafColors[i%4]});
      });
      this.forestBatch('桂樹樹幹',this.paperWorld?this.paperWorld.trunkGeometry():new T.CylinderGeometry(.12,.22,1,7),{color:0x76664b,roughness:.94},trunks,g);
      this.forestBatch('桂樹分枝',new T.CylinderGeometry(.055,.09,1,5),{color:0x76664b,roughness:.94},branches,g);
      this.forestBatch('桂樹樹冠',this.paperWorld?this.paperWorld.crownGeometry():new T.IcosahedronGeometry(1,1),{color:0xffffff,roughness:.88,flatShading:true},crowns,g);
      this.forestBatch('桂樹葉片',this.paperWorld?this.paperWorld.leafGeometry():new T.SphereGeometry(1,5,3),{color:0xffffff,roughness:.82},leaves,g);
      this.point('gui','桂樹林',-10,5,4.5);
    }
    buildForestMinerals(){
      const T=THREE,g=new T.Group();g.name='招搖山・金屬礦與玉石';this.scene.add(g);
      const metals=[[-5,4,1.25],[-8,8,1],[-9,-9,.95],[-2,-13,.8],[8,-11,1.05],[8,-2,.85]],jades=[[6.5,5.5,1.2],[-5.5,9,.9],[-13,-3,.75],[-4,-10,.8],[6,-12,.9],[8,-6,1.05]],bases=[],ore=[],jade=[];
      const add=(sites,kind)=>sites.forEach(([x,z,s],i)=>{
        for(let j=0;j<3;j++){const a=j*2.1+i;bases.push({x:x+Math.cos(a)*.42*s,y:(.27+j*.08)*s,z:z+Math.sin(a)*.35*s,sx:(.64+j*.08)*s,sy:(.42+j*.07)*s,sz:.62*s,ry:a,color:kind==='metal'?0x596259:0x607568});}
        for(let j=0;j<6;j++){const a=j*2.399+i,r=(.15+(j%3)*.22)*s,item={x:x+Math.cos(a)*r,y:(.52+(j%3)*.13)*s,z:z+Math.sin(a)*r,sx:(kind==='metal'?.29:.39)*s,sy:(.25+(j%2)*.09)*s,sz:(kind==='metal'?.24:.31)*s,ry:a,rz:(j-2)*.13,color:kind==='metal'?[0xd6b767,0xa98c50,0xe0cb85][j%3]:[0x75b398,0xa6c9ab,0x4c987c][j%3]};(kind==='metal'?ore:jade).push(item);}
      });
      add(metals,'metal');add(jades,'jade');
      this.forestBatch('含礦岩層',new T.DodecahedronGeometry(1,0),{color:0xffffff,roughness:.94,flatShading:true},bases,g);
      this.forestBatch('金屬礦露頭',new T.DodecahedronGeometry(1,0),{color:0xffffff,metalness:.76,roughness:.27,flatShading:true},ore,g);
      this.forestBatch('玉石露頭',new T.DodecahedronGeometry(1,1),{color:0xffffff,metalness:.04,roughness:.22},jade,g);
      this.point('metal','金屬礦',-5,4,1.7);this.point('jade','玉石',6.5,5.5,1.7);
    }
    lantern(x,z){if(this.paperWorld)return this.paperWorld.lantern(x,z);this.mesh(new THREE.CylinderGeometry(.055,.08,3.2,6),0x716b56,x,1.6,z);const l=this.mesh(new THREE.CylinderGeometry(.33,.3,.65,8),0xf4c776,x,3,z);l.material.emissive=new THREE.Color(0xb27928);this.mesh(new THREE.ConeGeometry(.45,.18,8),0x534e45,x,3.44,z);return l;}
    build(){
      if(this.o.chapter.id!=='C04')for(let i=0;i<18;i++){const a=i/18*Math.PI*2,x=Math.sin(a)*15,z=Math.cos(a)*15;if(i%3)this.tree(x,z,.8+(i%4)*.15);else this.rock(x,z,1.2);}
      // Paths are ground inlays; all text stays in accessible DOM panels.
      for(let i=0;i<12;i++){if(this.paperWorld){this.paperWorld.pathTile(Math.sin(i*.8)*.55,10-i*1.35,i);continue;}const slab=this.mesh(new THREE.CylinderGeometry(.65,.68,.06,6),0xa9ac8c,Math.sin(i*.8)*.55,.015,10-i*1.35);slab.rotation.y=i;}
      if(this.o.chapter.id==='C08')this.buildSnake();else if(this.o.chapter.id==='C04')this.buildForest();else this.buildGhost();
      this.cfg.targets.forEach(([id,label,x,z])=>{if(!this.points.some(p=>p.id===id))this.point(id,label,x,z,id==='snake'?4.5:2.6);});
    }
    paperCreature(group,id,height){
      this.paperFigure(group,root.GAME_MAP_ART?.creatures[id],height);
    }
    paperFigure(group,art,height){
      if(!art)return;
      group.children.forEach(child=>child.visible=false);
      this.figureTextures=this.figureTextures||new Map();const key=art.file||art.data;let texture=this.figureTextures.get(key);if(!texture){texture=new THREE.TextureLoader().load(art.data);texture.colorSpace=THREE.SRGBColorSpace;this.figureTextures.set(key,texture);}
      const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,alphaTest:.03,depthWrite:false}));sprite.center.set(.5,0);sprite.scale.set(height*art.width/art.height,height,1);group.add(sprite);group.userData.paperSprite=sprite;group.userData.paperHeight=height;group.userData.paperWidth=height*art.width/art.height;const shadow=new THREE.Mesh(new THREE.CircleGeometry(Math.min(.8,height*.24),28),new THREE.MeshBasicMaterial({color:0x233e37,transparent:true,opacity:.15,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.02;shadow.scale.y=.55;group.add(shadow);
    }
    buildSnake(){
      const T=THREE;
      if(this.paperWorld)this.paperWorld.cave();else{
      // An open arch frames the snake. The student remains outside the lair.
      for(const [x,y,z,s] of [[-4,1.6,-8,2.7],[4,1.6,-8,2.7],[-2.7,4,-8.3,2.3],[2.7,4,-8.3,2.3],[0,5.2,-8.5,2.5]]){const r=this.mesh(new T.DodecahedronGeometry(s),0x596b63,x,y,z);r.scale.z=.6;}
      this.mesh(new T.CircleGeometry(4.3,32),0x263f3a,0,2.4,-9.3);
      }
      this.snake=new T.Group();this.snake.position.set(0,0,-5.5);this.scene.add(this.snake);
      const pts=[];for(let i=0;i<=80;i++){const f=i/80,a=f*Math.PI*4.3;pts.push(new T.Vector3(Math.cos(a)*(2.4-f*1.4),.5+f*1.4,Math.sin(a)*(1.55-f*.6)));}pts.push(new T.Vector3(.5,2.4,1),new T.Vector3(.4,3,1.7));
      this.mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),140,.43,10,false),0x496d51,0,0,0,this.snake);
      this.snakeHead=this.sphere(0x5d7d53,.4,3,1.8,1.1,.65,1.05,this.snake);this.sphere(0xbec48c,.4,2.72,2.22,.87,.2,.72,this.snake);
      for(const s of [-1,1]){this.sphere(0xe4b860,.4+s*.72,3.26,2.28,.28,.3,.22,this.snake);this.sphere(0x172b28,.4+s*.72,3.27,2.47,.05,.23,.05,this.snake);}
      this.liji=this.person('liji');this.liji.position.set(5,0,3);this.liji.rotation.y=-.7;this.scene.add(this.liji);
      this.dog=new T.Group();this.dog.position.set(3.3,0,3.8);this.sphere(0xa88c61,0,.62,0,.3,.38,.7,this.dog);this.sphere(0xc2ab7a,0,.95,-.58,.3,.3,.34,this.dog);for(const s of [-1,1]){this.mesh(new T.ConeGeometry(.17,.36,4),0x806d50,s*.21,1.23,-.57,this.dog);for(const z of [-.4,.4])this.box(0x8e7854,s*.21,.25,z,.16,.5,.17,this.dog);}this.scene.add(this.dog);
      const tray=this.mesh(new T.CylinderGeometry(.75,.75,.1,20),0x7a6e4c,-3,.18,1);for(let i=0;i<5;i++)this.mesh(new T.CylinderGeometry(.2,.22,.16,10),0xe5c48a,-3+Math.sin(i*2)*.35,.32,1+Math.cos(i*2)*.3);
      this.baitGroup=new T.Group();this.baitGroup.position.set(.2,.25,-2.4);this.baitGroup.visible=false;this.scene.add(this.baitGroup);for(let i=0;i<5;i++)this.mesh(new T.CylinderGeometry(.2,.22,.15,10),0xf0c885,Math.sin(i*2)*.4,0,Math.cos(i*2)*.3,this.baitGroup);
      this.label('蛇穴',0,6.2,-8,3);this.point('liji','李寄',5,3);this.point('bait','蜜餅與戰術',-3,1,1.3);
      this.paperCreature(this.snake,'snake',4.8);this.paperCreature(this.dog,'dog',1.55);
      this.lantern(-6,-3);this.lantern(6,-3);
    }
    buildForest(){
      const T=THREE;this.buildGuiGrove();this.buildForestMinerals();this.paperWorld?.sea();this.ape=new T.Group();this.ape.position.set(2,0,-4);this.scene.add(this.ape);
      this.sphere(0x795b43,0,1.1,0,.65,.85,.48,this.ape);this.sphere(0x8e735a,0,2,0,.5,.47,.42,this.ape);this.sphere(0xc0a079,0,1.94,-.28,.34,.28,.21,this.ape);
      for(const s of [-1,1]){this.sphere(0xf4ead3,s*.48,2.06,0,.23,.29,.15,this.ape);this.sphere(0x263732,s*.14,2.05,-.46,.045,.045,.02,this.ape);this.box(0x775d43,s*.7,.77,-.1,.24,1.3,.29,this.ape);this.box(0x685940,s*.31,.3,.06,.25,.6,.28,this.ape);}
      const migu=this.tree(-6,-1,1,true);for(let i=0;i<5;i++){const orb=this.mesh(new T.OctahedronGeometry(.14),0xffe1a1,Math.sin(i*2)*.9,2.3+i*.15,Math.cos(i*2)*.65,migu);orb.material.emissive=new T.Color(0x9e7532);}this.point('migu','迷穀',-6,-1,4);
      this.paperCreature(this.ape,'ape',2.7);
      if(this.paperWorld)this.paperWorld.flowerPatch(6,2,true);else{
      for(let i=0;i<7;i++){const x=6+Math.sin(i)*.4,z=2+Math.cos(i)*.4;this.mesh(new T.ConeGeometry(.1,.7,4),0x7b9e77,x,.35,z);this.sphere(0x8ab7bf,x,.72,z,.12,.09,.12);}}
      this.point('zhuyu','祝餘',6,2,1.5);
      this.tree(-7,5,1.2);this.point('ordinary','山林草木',-7,5,4.3);
      this.lightPath=[];for(let i=0;i<14;i++){const p=this.mesh(new T.OctahedronGeometry(.1),0xf9e0a0,Math.sin(i*.4)*3,.13,3-i*.9);p.material.emissive=new T.Color(0x9b8429);p.visible=false;this.lightPath.push(p);}
      this.label('招搖之山',0,5.5,-10,4);this.lantern(7,-7);
    }
    pavilion(x,z){
      if(this.paperWorld)return this.paperWorld.pavilion(x,z);
      const T=THREE;this.box(0x777b70,x,.12,z,4,.24,3.6);for(const a of [-1,1])for(const b of [-1,1])this.mesh(new T.CylinderGeometry(.08,.11,3.2,8),0x8a6b55,x+a*1.7,1.7,z+b*1.4);const roof=this.mesh(new T.ConeGeometry(3.5,1.25,4),0x4e6e72,x,3.7,z);roof.rotation.y=Math.PI/4;roof.scale.z=.9;this.box(0x8c6f50,x,1,z,2.9,.16,1.2);
    }
    buildGhost(){
      const T=THREE;this.paperWorld?.town();this.pavilion(-8,-3);this.pavilion(8,2);this.pavilion(0,-9);
      this.king=this.person('king');this.king.position.set(0,.45,-8);this.scene.add(this.king);this.box(0x596a78,0,.3,-8,2.7,.6,2.7);this.box(0x546975,0,1.2,-8.6,1.4,2,.3);
      this.shaman=this.person('shaman');this.shaman.position.set(4,0,-3);this.scene.add(this.shaman);
      this.residents=[];for(let i=0;i<6;i++){const r=this.person('resident');r.position.set(-5+(i%3)*3,0,1-Math.floor(i/3)*4);r.rotation.y=i*1.3;this.scene.add(r);this.residents.push(r);}
      this.book=this.box(0xe9dcc0,0,.85,8,1,.09,.65);this.box(0x756e55,0,.55,8,1.6,.12,1);for(const x of [-.6,.6])this.box(0x756e55,x,.27,8,.1,.55,.7);
      this.point('king','鬼王',0,-8,3.3);this.point('shaman','巫者',4,-3,2.7);this.point('record','歸途書案',0,8,1.6);
      for(const x of [-11,-5,5,11])this.lantern(x,-5);this.label('鬼國',0,5.1,-10,3);
      this.sick=this.sphere(0x9ab993,0,3,-8,.2,.2,.2);this.sick.visible=false;
    }
    initExploration(){
      this.engaged=false;this.contactArmed=true;this.pointers=new Map();this.route=[];this.pitch=.58;this.zoom=1;this.running=false;this.renderYaw=this.yaw;this.nearText='';
      const saved=root.GameExplore3D.pose(this.o.explorationState);if(saved){if(root.GameExplore3D.clear(saved,this.blockers))this.hero.position.set(saved.x,0,saved.z);this.yaw=saved.yaw;this.renderYaw=saved.yaw;this.pitch=saved.pitch;this.zoom=saved.zoom;}
      this.cameraFocus=this.hero.position.clone();this.cameraFocus.y=1.25;this.cameraReady=false;
      this.foeId={C04:'ape',C08:'snake',C09:'king'}[this.o.chapter.id];this.foe=this[this.foeId];this.foeLabel={ape:'白耳猩猩',snake:'庸嶺大蛇',king:'鬼王'}[this.foeId];
      if(!this.points.some(p=>p.id===this.foeId))this.point(this.foeId,this.foeLabel,this.foe.position.x,this.foe.position.z,3.5);
      this.actorHomes=new Map();for(const g of [this.ape,this.snake,this.dog,this.liji,this.king,this.shaman,...(this.residents||[])])if(g)this.actorHomes.set(g,g.position.clone());
      this.contactRing=new THREE.Mesh(new THREE.TorusGeometry(1.9,.025,5,56),new THREE.MeshBasicMaterial({color:0xd4ac58,transparent:true,opacity:.7,depthWrite:false}));this.contactRing.rotation.x=-Math.PI/2;this.scene.add(this.contactRing);
      this.destinationMarker=new THREE.Mesh(new THREE.TorusGeometry(.35,.035,5,32),new THREE.MeshBasicMaterial({color:0xffdf8c,transparent:true,opacity:.85,depthWrite:false}));this.destinationMarker.rotation.x=-Math.PI/2;this.destinationMarker.visible=false;this.scene.add(this.destinationMarker);
      this.pathDots=[];for(let i=0;i<18;i++){const dot=new THREE.Mesh(new THREE.CircleGeometry(.07,8),new THREE.MeshBasicMaterial({color:0xf4dc98,transparent:true,opacity:.8,depthWrite:false}));dot.rotation.x=-Math.PI/2;dot.visible=false;this.scene.add(dot);this.pathDots.push(dot);}
      if(this.distanceToFoe()<3.4)this.contactArmed=false;
    }
    distanceToFoe(){return this.foe?Math.hypot(this.hero.position.x-this.foe.position.x,this.hero.position.z-this.foe.position.z):Infinity;}
    navigate(x,z,stop=.25,arrival=null){
      const waypoints=root.GameExplore3D.path(this.hero.position,{x,z},this.blockers);if(!waypoints.length){this.notice('這裡被地形擋住了，請選附近空地。');return false;}
      this.followFoe=false;this.route=waypoints;this.target={x,z,stop,arrival};this.destinationMarker.position.set(x,.065,z);this.destinationMarker.visible=true;this.drawRoute();return true;
    }
    drawRoute(){
      const points=[this.hero.position,...this.route];let length=0;for(let i=1;i<points.length;i++)length+=Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z);
      this.pathDots.forEach((dot,i)=>{let d=(i+1)*.75;dot.visible=!!this.target&&d<length;if(!dot.visible)return;for(let j=1;j<points.length;j++){const a=points[j-1],b=points[j],len=Math.hypot(b.x-a.x,b.z-a.z);if(d<=len){dot.position.set(a.x+(b.x-a.x)*d/len,.055,a.z+(b.z-a.z)*d/len);break;}d-=len;}});
    }
    zoomCamera(delta){this.zoom=root.GameExplore3D.clamp(this.zoom+delta,.65,1.35);}
    bind(){
      this.el('#s3d-guide').onclick=()=>this.guide();this.el('#s3d-act').onclick=()=>this.interact();this.el('#s3d-run').onclick=()=>{this.running=!this.running;this.el('#s3d-run').setAttribute('aria-pressed',String(this.running));};this.host.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>{const a=b.dataset.tool;if(a==='read')this.showRead();else if(a==='camera-menu'){const open=this.host.classList.toggle('camera-tools-open');b.setAttribute('aria-expanded',String(open));b.setAttribute('aria-label',open?'收起視角工具':'展開視角工具');}else if(a==='camera'){this.yaw=.28;this.pitch=.58;this.zoom=1;this.notice('鏡頭已回正。');}else if(a==='zoom-in')this.zoomCamera(-.1);else if(a==='zoom-out')this.zoomCamera(.1);else if(a==='exit')this.exit();else this.help();});
      const canvas=this.renderer.domElement;
      this.listen(canvas,'pointerdown',e=>{if(this.panel)return;e.preventDefault();canvas.setPointerCapture(e.pointerId);this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});this.drag={id:e.pointerId,lastX:e.clientX,lastY:e.clientY,moved:0};if(this.pointers.size===2){const [a,b]=[...this.pointers.values()];this.pinch={distance:Math.hypot(a.x-b.x,a.y-b.y),zoom:this.zoom};this.drag.moved=100;}});
      this.listen(canvas,'pointermove',e=>{const d=this.drag;if(!d||!this.pointers.has(e.pointerId)||this.panel)return;this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(this.pointers.size===2){const [a,b]=[...this.pointers.values()],distance=Math.hypot(a.x-b.x,a.y-b.y);if(this.pinch)this.zoom=root.GameExplore3D.clamp(this.pinch.zoom*this.pinch.distance/Math.max(10,distance),.65,1.35);d.moved=100;return;}if(d.id!==e.pointerId)return;const dx=e.clientX-d.lastX,dy=e.clientY-d.lastY;d.moved+=Math.hypot(dx,dy);if(d.moved>5){this.yaw-=dx*.006;this.pitch=root.GameExplore3D.clamp(this.pitch+dy*.004,.36,1.05);}d.lastX=e.clientX;d.lastY=e.clientY;});
      const release=e=>{const d=this.drag;if(e.type==='pointerup'&&d?.id===e.pointerId&&d.moved<7&&!this.panel)this.pick(e);this.pointers.delete(e.pointerId);this.pinch=null;this.drag=null;};for(const ev of ['pointerup','pointercancel','lostpointercapture'])this.listen(canvas,ev,release);
      this.listen(canvas,'wheel',e=>{if(this.panel)return;e.preventDefault();this.zoomCamera(e.deltaY*.0006);},{passive:false});this.listen(canvas,'contextmenu',e=>e.preventDefault());
      this.listen(canvas,'webglcontextlost',e=>{e.preventDefault();this.target=null;this.showPanel('場景需要重新開啟','<p>3D繪圖暫時中斷，已答文印仍會保留。先返回地圖，之後可以再進入。</p>',[{label:'返回',action:()=>this.exit(true)}]);});
      this.listen(window,'resize',()=>this.resize());if(window.visualViewport)this.listen(window.visualViewport,'resize',()=>this.resize());
      this.listen(window,'blur',()=>{this.keys={};this.joy={x:0,y:0};this.target=null;this.route=[];this.drag=null;this.pointers.clear();this.resetStick();});
      this.listen(document,'visibilitychange',()=>{if(document.hidden){this.keys={};this.joy={x:0,y:0};this.last=performance.now();this.resetStick();}});
      this.listen(document,'keydown',e=>this.key(e),true);this.listen(document,'keyup',e=>{delete this.keys[e.key.toLowerCase()];},true);
      const joy=this.el('.s3d-joystick');let stickId=null;
      const move=e=>{const r=joy.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,len=Math.hypot(dx,dy),lim=r.width*.32,s=len>lim?lim/len:1;this.joy={x:dx*s/lim,y:dy*s/lim};joy.firstElementChild.style.transform=`translate(${dx*s}px,${dy*s}px)`;this.target=null;};
      this.listen(joy,'pointerdown',e=>{if(this.panel)return;e.preventDefault();stickId=e.pointerId;joy.setPointerCapture(e.pointerId);move(e);});this.listen(joy,'pointermove',e=>{if(stickId===e.pointerId&&!this.panel)move(e);});for(const ev of ['pointerup','pointercancel','lostpointercapture'])this.listen(joy,ev,()=>{stickId=null;this.joy={x:0,y:0};this.resetStick();});
    }
    resetStick(){const knob=this.el('.s3d-joystick span');if(knob)knob.style.transform='translate(0,0)';}
    key(e){
      if(this.disposed)return;const key=e.key.toLowerCase(),isMove=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift',' '].includes(key);
      if(key==='escape'){e.preventDefault();e.stopImmediatePropagation();if(this.panel)this.closePanel();else this.exit();return;}
      if(this.panel){if(key==='tab'){const f=[...this.el('.s3d-panel').querySelectorAll('button:not(:disabled),a')];if(f.length&&(e.shiftKey&&document.activeElement===f[0]||!e.shiftKey&&document.activeElement===f.at(-1))){e.preventDefault();(e.shiftKey?f.at(-1):f[0]).focus();}}if(['1','2','3','4'].includes(key)){const b=this.el(`[data-3d-answer="${'ABCD'[Number(key)-1]}"]`);if(b){e.preventDefault();b.click();}}if(isMove)e.preventDefault();e.stopImmediatePropagation();return;}
      if(isMove){e.preventDefault();e.stopImmediatePropagation();this.keys[key]=true;this.target=null;this.route=[];}else if(key==='e'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)this.interact();}else if(['q','r','+','-'].includes(key)){e.preventDefault();e.stopImmediatePropagation();if(key==='q')this.yaw+=.18;else if(key==='r')this.yaw-=.18;else this.zoomCamera(key==='+'?-.08:.08);}
    }
    resize(){if(this.disposed)return;const w=this.host.clientWidth,h=window.visualViewport?.height||innerHeight;this.host.style.height=h+'px';this.renderer.setSize(w,h);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.distance=w/h<.85?25:20;}
    get stage(){const i=this.o.questions.findIndex(q=>!this.done.has(q.id));return i<0?this.o.questions.length:i;}
    get goal(){return this.points.find(p=>p.id===this.foeId);}
    updateQuest(){
      const complete=this.stage>=this.o.questions.length;
      this.el('#s3d-task').textContent=complete?'本章題目全部完成，可收回信物。':`自由探索，碰觸${this.foeLabel}進入閱讀對戰。`;this.el('#s3d-progress').textContent=`${this.o.profile.name} · 答題進度 ${this.done.size}/${this.o.questions.length} 題${this.o.preview?' · 試玩不計分':` · 積分 ${this.o.getScore?.()??0}/1000 XP（經驗值）`}`;
      this.marker.visible=!complete;
      this.el('#s3d-guide').hidden=complete;this.el('#s3d-act').textContent=complete?'收回信物':'靠近後互動';if(this.contactRing)this.contactRing.visible=!complete;
      // Reconstruct durable scene outcomes from completed reading tasks.
      if(this.o.chapter.id==='C08'&&this.stage>=this.o.questions.length)this.setBattleComplete();if(this.o.chapter.id==='C04'&&this.stage>=1){this.migu=true;this.lightPath.forEach(p=>p.visible=true);}if(this.goal)this.marker.position.set(this.goal.x,0,this.goal.z);this.updateNear();
    }
    nearest(){let best=null,dist=3;for(const p of this.points){const d=Math.hypot(this.hero.position.x-p.x,this.hero.position.z-p.z);if(d<dist){dist=d;best=p;}}return best;}
    updateNear(){const complete=this.stage>=this.o.questions.length,p=this.nearest(),distance=this.distanceToFoe(),text=complete?'本關已完成，可收回信物。':distance<=2.3?`${this.foeLabel}就在身邊 · 碰觸光圈或按E互動`:p?`靠近${p.label} · 可觀察`:`${this.foeLabel}約${Math.ceil(distance)}步外 · 碰觸光圈即可對戰`;if(text!==this.nearText){this.el('#s3d-near').textContent=text;this.nearText=text;}this.el('#s3d-act').disabled=!!this.panel||(!complete&&!p&&distance>2.3);this.el('#s3d-act').textContent=complete?'收回信物':distance<=2.3?'與神怪對戰':p?'觀察'+p.label:'靠近後互動';}
    openBattle(){if(this.stage>=this.o.questions.length){this.finish();return true;}if(!this.engaged&&this.distanceToFoe()>2.3){this.notice('先走近神怪，碰觸光圈後就會進入對戰。');return false;}this.engaged=true;this.contactArmed=false;this.showQuestion(this.o.questions[this.stage]);return true;}
    checkContact(){const state=root.GameExplore3D.contact(this.distanceToFoe(),this.contactArmed,!!this.panel||document.hidden||this.stage>=this.o.questions.length);this.contactArmed=state.armed;if(state.trigger){this.target=null;this.route=[];this.openBattle();}return state.trigger;}
    guide(){if(this.stage>=this.o.questions.length)return;this.followFoe=this.navigate(this.foe.position.x,this.foe.position.z,.6);this.lastFollow=this.t;this.notice(`正前往${this.foeLabel}，碰觸後開戰；移動搖桿或按方向鍵可取消帶路。`);}
    pick(e){
      const r=this.renderer.domElement.getBoundingClientRect(),pointer=new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),ray=new THREE.Raycaster();ray.setFromCamera(pointer,this.camera);
      const labels=ray.intersectObjects(this.points.map(p=>p.sprite));if(labels.length){const point=this.points.find(p=>p.sprite===labels[0].object);if(point){this.navigate(point.x,point.z,point.id===this.foeId ? .6 : 1.4,point.id===this.foeId?null:()=>this.interact());return;}}
      const actors=this.foe?.userData.paperSprite?ray.intersectObject(this.foe.userData.paperSprite):[];if(actors.length){this.guide();return;}
      const hits=ray.intersectObject(this.floor);if(hits.length){const p=hits[0].point;if(Math.hypot(p.x,p.z)<14)this.navigate(p.x,p.z);}
    }
    interact(){
      if(this.panel)return;if(this.stage>=this.o.questions.length){this.finish();return;}if(this.distanceToFoe()<=2.3){this.openBattle();return;}const p=this.nearest();if(!p){this.notice('再靠近一點，就能看清線索。');return;}this.target=null;this.route=[];
      if(this.o.chapter.id==='C04')this.forestAction(p);else if(this.o.chapter.id==='C08')this.snakeAction(p);else this.ghostAction(p);
    }
    observation(title,quote,note){this.showPanel(title,'<p>原文：'+esc(quote)+'</p><p>'+esc(note)+'</p><p class="s3d-note">自由觀察，不另加題、不回復生命值。</p>',[{label:'對照全文',action:()=>this.showRead(()=>this.observation(title,quote,note))},{label:'繼續探索',primary:true,action:()=>this.closePanel()}]);}
    forestAction(p){
      if(p.id==='ape'){this.openBattle();return;}
      const info={gui:['桂樹林','招搖之山，臨於西海之上，多桂，多金玉。','山上長著茂密的桂樹。'],metal:['金屬礦','多桂，多金玉。','岩層之間可以看見金屬礦露頭。'],jade:['玉石','多桂，多金玉。','山徑旁蘊藏著玉石。'],migu:['迷穀','其狀如穀而黑理，其華四照，其名曰迷穀，佩之不迷。','黑色木紋與花朵光芒，是辨認迷穀的線索。'],zhuyu:['祝餘','其狀如韭而青華，其名曰祝餘，食之不飢。','葉如韭菜、開青色花。故事中的特殊功能以原文為準。'],ordinary:['山林草木','招搖之山，臨於西海之上。','這些草木是場景點綴，選文未記載其特殊能力。']};
      if(p.id==='migu'){this.migu=true;this.lightPath.forEach(l=>l.visible=true);}if(info[p.id])this.observation(...info[p.id]);
    }
    snakeAction(p){
      if(p.id==='snake'){this.openBattle();return;}
      if(p.id==='liji')this.observation('李寄與咋蛇犬','寄乃告請好劍及咋蛇犬。','李寄先準備好劍與犬，之後才前往蛇穴。走近大蛇即可進入本關閱讀對戰。');
      else if(p.id==='bait')this.observation('蜜漿糕餅','先將數石糕餅，用蜜漿灌之，以置穴口。','李寄用糕餅引蛇；犬與好劍也在她的計畫之中。');
    }
    ghostAction(p){
      if(p.id==='king'){this.openBattle();return;}
      const info={residents:['鬼國居民','見人皆揖之，而人皆不見己。','仔細辨認原文中行禮與不回應的動作各由誰做。'],shaman:['巫者','陽氣逼人','這是故事中的神怪設定；居民、巫者與鬼王的反應，要回到完整選文核對。'],record:['歸途書案','鬼國','書案保存本篇選文。走近鬼王，就會開啟本關閱讀對戰。']};if(info[p.id])this.observation(...info[p.id]);
    }
    battlePanel(message=''){if(this.battleFinished){this.dialog('李寄斫蛇成功','蜜餅先引蛇，犬就囓咋，李寄從後斫蛇。順序練習不另計分；接著依完整選文理解李寄的行動。',()=>this.showQuestion(this.o.questions[1]));return;}const steps=['蜜餅引蛇','放犬囓咋','李寄從後斫蛇'];this.showPanel('與李寄協作',`<p>你負責判斷時機，由李寄持劍斬蛇。依選文安排三個動作。</p><ol class="s3d-sequence">${steps.map((s,i)=>`<li class="${i<this.sequence.length?'done':''}">${i<this.sequence.length?'✓ '+esc(s):'待安排'}</li>`).join('')}</ol><p class="s3d-note">${esc(message||'這是戰術練習，不另加題數；完成後再完成本章題目。')}</p>`,[{label:'先回場景',action:()=>this.closePanel()},...['放置蜜餅','放出獵犬','示意李寄揮劍'].map((label,i)=>({label,action:()=>this.battle(i)}))]);}
    battle(i){
      if(i!==this.sequence.length){this.battlePanel(i<this.sequence.length?'這一步已完成。接下來該由誰行動？':'順序還沒接上。蛇要先被引出並受牽制，李寄才有機會從後斫蛇。');return;}
      this.sequence.push(i);this.closePanel();
      if(i===0){this.baitGroup.visible=true;this.snake.position.z=-4.8;this.notice('蜜香引蛇，蛇開始啖食。再次靠近蜜餅處安排下一步。');}
      else if(i===1){this.dog.position.set(1.8,0,-2.5);this.dog.rotation.y=.5;this.notice('獵犬從側面牽制大蛇。輪到李寄了。');}
      else{this.setBattleComplete();this.notice('李寄從後斫蛇，庸嶺的禍患終於解除。');}
      // Let the result remain visible; the next interaction continues the task.
      if(i===2)this.battleFinished=true;
    }
    setBattleComplete(){if(!this.snake)return;this.snake.rotation.z=-.3;this.snake.scale.y=.62;this.liji.position.set(2.8,0,-1.6);const p=this.points.find(p=>p.id==='liji');if(p){p.x=2.8;p.z=-1.6;p.sprite.position.set(2.8,2.6,-1.6);}this.dog.position.set(2,0,-2.6);this.baitGroup.visible=true;this.sequence=[0,1,2];this.battleFinished=true;}
    dialog(title,body,next,label='完成閱讀題'){this.showPanel(title,`<p>${esc(body)}</p>`,[{label:'查看原文',action:()=>this.showRead(()=>this.dialog(title,body,next,label))},{label,primary:true,action:next}]);}
    showRead(after){const c=this.o.chapter;this.showPanel(c.title+' · 選文',`<div class="s3d-source">${esc(c.source.exam)} 第${esc(c.source.question_numbers)}題<br>${esc(c.source.literary_source)}</div><div class="s3d-reading">${readingMarkup(c)}</div><p class="s3d-note">${esc(c.reading.mode)}。場景與角色對話為遊戲改寫；作答以選文為準。</p>`,[{label:'收起全文',primary:true,action:()=>{this.read=true;this.o.onRead?.();if(after)after();else this.closePanel();}}]);}
    showQuestion(q){
      if(!this.o.preview&&(this.o.getBattleHP?.()??100)<=0){this.showPanel('生命值不足，先補給',`${this.o.battleView?.()||''}<p>請從背包使用回神露；若尚未持有，可返回總地圖的旅途商店購買。已完成的題目與積分會保留。</p>`,[{label:'背包道具',primary:true,action:()=>this.showItems(()=>this.showQuestion(q))},{label:'查看原文',action:()=>this.showRead(()=>this.showQuestion(q))},{label:'返回總地圖',action:()=>this.exit()}]);return;}
      if(this.done.has(q.id)){this.dialog('這道題目已完成','閱讀成果已保存，不會重複獲得經驗。繼續尋找下一個線索。',()=>this.closePanel(),'回到場景');return;}
      if(this.o.questions[this.stage]?.id!==q.id){this.notice('先依本章任務完成前一道題目。');this.closePanel();return;}
      const prompt=this.o.text?this.o.text(q.prompt,q.prompt.includes('夢蝶')):q.prompt.replaceAll('夢蝶',this.o.profile.name).replaceAll('{name}',this.o.profile.name);
      this.showPanel('閱讀對戰 · '+q.id,`${this.o.battleView?.()||''}<div class="battle-reading-layout">${root.GameRules.battlePassage(this.o.chapter)}<section class="battle-question" aria-label="本回合考題"><p class="s3d-question-source"><strong>${esc(root.GameRules.questionSource(q,this.o.chapter))}</strong></p><p class="s3d-question">${root.GameRules.questionMarkup(q,prompt)}</p>${q.presentation_note?`<p class="s3d-note">${esc(q.presentation_note)}</p>`:''}<div class="s3d-answers">${q.options.map(o=>`<button data-3d-answer="${o.id}"><b>${o.id}</b><span>${esc(o.text)}</span></button>`).join('')}</div></section></div><p class="s3d-note">${this.o.preview?'獨立試玩，不寫入正式成績。':'每題答對造成20點傷害，＋20 XP（經驗值）、墨幣＋3；最後一題答對即擊倒對手。答錯受到12點傷害，使用護心盾後可減半；同題不重複給分。'}依選文作答，插圖不增加判分條件。可按1～4選擇。</p>`,[{label:'背包道具',action:()=>this.showItems(()=>this.showQuestion(q))},{label:'重讀原文',action:()=>this.showRead(()=>this.showQuestion(q))},{label:'觀察弱點',action:()=>this.showPanel('觀察與招式預告',`<p>${esc(q.hint)}</p>`,[{label:'回到對戰',primary:true,action:()=>this.showQuestion(q)}])},{label:'佩戴信物',action:()=>this.showTokens(()=>this.showQuestion(q))},{label:'先回場景',action:()=>this.closePanel()}],{question:true});
      this.host.querySelectorAll('[data-3d-answer]').forEach(b=>b.onclick=()=>this.answer(q,b.dataset['3dAnswer']||b.getAttribute('data-3d-answer')));
    }
    answer(q,choice){
      if(this.done.has(q.id))return;let result;try{result=this.o.onAnswer(q.id,choice);}catch(e){this.notice(e.message);return;}if(!result||result.repeated)return;
      if(result.correct){this.done.add(q.id);this.updateQuest();this.showPanel('出招命中，答題正確',`${this.o.battleView?.(result)||''}<p class="s3d-result">答案 ${q.answer} · ${esc(q.options.find(o=>o.id===q.answer).text)}</p><p>${esc(q.explanation)}</p><blockquote>${esc(q.evidence)}</blockquote><p class="s3d-note">${this.o.preview?'獨立試玩進度，返回後不會寫入主線。':`造成${result.damage}點傷害 · ＋${result.points} XP（經驗值） · 墨幣＋${result.coins} · 累積 ${result.score}/1000 XP（經驗值）。已同步保存。`}</p>`,[{label:this.stage>=this.o.questions.length?'完成這段異聞':'下一回合',primary:true,action:()=>this.openBattle()}]);}
      else this.showPanel('受到反擊',`${this.o.battleView?.(result)||''}${root.GameBattle?.clueMarkup(this.o.chapter,q)||''}<p class="s3d-note">可以重讀、重試。已完成的題目會保留。${this.o.preview?'試玩不影響正式成績。':`${result.guarded?`護心盾抵擋${result.damagePrevented}點傷害，防護已解除。`:``}受到${result.damage}點反擊，剩餘${result.heroHP}生命值；需要回血時，請從背包使用回神露。補答答對仍取得20 XP（經驗值）。`}</p>`,[{label:'背包道具',action:()=>this.showItems(()=>this.showQuestion(q))},{label:'重讀原文',action:()=>this.showRead(()=>this.showQuestion(q))},...((this.o.getBattleHP?.()??100)>0?[{label:'再試一次',primary:true,action:()=>this.showQuestion(q)}]:[]),{label:'返回總地圖',action:()=>this.exit()}]);
    }
    showItems(after){
      const body=this.o.itemView?.()||'<p>獨立試玩不會動用正式背包。正式旅程購買商品後，可在這裡選擇使用。</p>';
      this.showPanel('背包 · 旅途道具',body,[{label:'回到對戰',primary:true,action:after}]);
      this.host.querySelectorAll('[data-battle-use]').forEach(b=>b.onclick=()=>{
        const result=this.o.onUseItem?.(b.dataset.battleUse||b.getAttribute('data-battle-use'));if(!result)return;
        this.notice(root.GameShop.useMessage(result));this.showItemUse(result,after);
      });
    }
    showItemUse(result,after){
      this.showPanel(result.item==='heal'?'回神露 · 生命回復':'護心盾 · 防護展開',`${this.o.battleView?.(undefined,result)||''}<p>${esc(root.GameShop.useMessage(result))}</p><p class="s3d-note">生命值 ${result.heroHP} / ${result.heroMaxHP} · 背包剩餘 ${result.remaining} ${result.item==='heal'?'瓶':'面'}。${result.item==='guard'?'防護會保留到下一次反擊。':''}</p>`,[{label:'回到對戰',primary:true,action:after},{label:'返回背包',action:()=>this.showItems(after)}]);
    }
    showTokens(after){
      const tokens=this.o.getTokens?.()||[];
      this.showPanel('背包 · 佩戴信物','<p>佩戴一件信物可增加5點生命值上限；閱讀進度與已完成題目會保留。</p><div class="battle-token-menu">'+tokens.map(t=>'<button type="button" data-3d-token="'+esc(t.id)+'" aria-pressed="'+String(t.equipped)+'">'+t.art+'<span>'+esc(t.name)+'</span><small>'+(t.equipped?'已佩戴 · 點選卸下':'點選佩戴')+'</small></button>').join('')+'</div>'+(tokens.length?'':'<p>尚未取得信物，先完成故事取得收藏。</p>'),[{label:'回到對戰',primary:true,action:after}]);
      this.host.querySelectorAll('[data-3d-token]').forEach(b=>b.onclick=()=>{this.o.onEquipToken?.(b.dataset['3dToken']||b.getAttribute('data-3d-token'));this.showTokens(after);});
    }
    showPanel(title,body,actions,{question=false}={}){
      this.keys={};this.joy={x:0,y:0};this.target=null;this.drag=null;this.resetStick();this.panel={title};this.el('.s3d-tools').inert=true;this.el('.s3d-prompt').inert=true;this.host.classList.add('has-panel');this.host.querySelectorAll('.s3d-tools button, .s3d-prompt button').forEach(b=>b.disabled=true);
      const host=this.el('.s3d-panel-root');host.hidden=false;host.innerHTML=`<section class="s3d-panel" role="dialog" aria-modal="true" aria-labelledby="s3d-panel-title"><header><div>${question?'':`<span class="s3d-kicker">${esc(this.cfg.name)}</span>`}<h2 id="s3d-panel-title">${esc(title)}</h2></div><button class="s3d-panel-close" aria-label="收起視窗">×</button></header><div class="s3d-panel-body">${body}</div><footer>${actions.map((a,i)=>`<button data-panel-action="${i}" class="${a.primary?'s3d-primary':''}">${esc(a.label)}</button>`).join('')}</footer></section>`;host.querySelector('.s3d-panel-close').onclick=()=>this.closePanel();host.querySelectorAll('[data-panel-action]').forEach(b=>b.onclick=()=>actions[Number(b.dataset.panelAction)].action());root.GameBattle?.bind(host);host.querySelector('footer button')?.focus({preventScroll:true});
    }
    closePanel(){this.panel=null;this.engaged=false;if(this.distanceToFoe()<=3.4)this.contactArmed=false;this.el('.s3d-tools').inert=false;this.el('.s3d-prompt').inert=false;this.el('.s3d-panel-root').hidden=true;this.el('.s3d-panel-root').innerHTML='';this.host.classList.remove('has-panel');this.host.querySelectorAll('.s3d-tools button, .s3d-prompt button').forEach(b=>b.disabled=false);this.updateNear();this.el('#s3d-guide').focus({preventScroll:true});}
    help(){this.showPanel('在書中幻境行走','<p>點地面自動繞過樹木與岩石；WASD、方向鍵或左下搖桿也能移動。按住Shift或點「快走」可加快腳步。</p><p>拖曳畫面可以左右旋轉、上下調整視角；滾輪、雙指縮放或＋／－按鈕可拉近與拉遠。Q、R可轉鏡頭，「正視」還原視角。</p><p>碰觸神怪的金色光圈後，才開啟原有的文章與閱讀對戰。「尋找妖怪」會帶你走過去，不會跳過路程；草木、人物可自由觀察。重讀文章不回血。</p><p>Esc收起視窗；在場景中按Esc可返回總地圖。作答時移動與鏡頭會暫停，關閉對戰後不會立刻重複觸發。</p>',[{label:'知道了，繼續探索',primary:true,action:()=>this.closePanel()}]);}
    notice(msg){const n=this.el('.s3d-notice');n.textContent=msg;n.classList.add('visible');clearTimeout(this.noticeTimer);this.noticeTimer=setTimeout(()=>n.classList.remove('visible'),4200);}
    finish(){this.showPanel('把異聞帶回書頁',`<p>${esc(this.o.profile.name)}，這裡的${this.o.questions.length}道閱讀題已全部完成。</p><p>${esc(this.o.preview?'你可以返回封面試玩其他3D場景，再建立正式旅程。':'返回後即可收回故事書頁與信物，繼續前往下一則異聞。')}</p>`,[{label:'留在場景看看',action:()=>this.closePanel()},{label:this.o.preview?'返回封面':'收回信物',primary:true,action:()=>this.exit()}]);}
    exit(failed=false){if(this.disposed)return;const opts=this.o;if(this.hero)opts.onExploreState?.({x:this.hero.position.x,z:this.hero.position.z,yaw:this.yaw,pitch:this.pitch,zoom:this.zoom});this.destroy();active=null;opts.onClose?.({complete:this.stage>=opts.questions.length,failed});}
    move(dt){
      if(this.followFoe&&this.target&&this.t-(this.lastFollow??0)>.45){this.lastFollow=this.t;const f=this.foe.position;if(Math.hypot(f.x-this.target.x,f.z-this.target.z)>.5){const route=root.GameExplore3D.path(this.hero.position,f,this.blockers);if(route.length){this.route=route;this.target.x=f.x;this.target.z=f.z;this.destinationMarker.position.set(f.x,.065,f.z);}}}
      let x=(this.keys.d||this.keys.arrowright?1:0)-(this.keys.a||this.keys.arrowleft?1:0)+this.joy.x,z=(this.keys.s||this.keys.arrowdown?1:0)-(this.keys.w||this.keys.arrowup?1:0)+this.joy.y;
      const p=this.hero.position;if(this.target){while(this.route.length>1&&Math.hypot(this.route[0].x-p.x,this.route[0].z-p.z)<.25)this.route.shift();const next=this.route[0]||this.target,dx=next.x-p.x,dz=next.z-p.z,len=Math.hypot(dx,dz),stop=this.route.length<=1?this.target.stop:.16;if(len>stop){x=dx/len;z=dz/len;}else{const arrival=this.target.arrival;this.target=null;this.route=[];x=z=0;arrival?.();}}
      else{const rx=x*Math.cos(this.yaw)+z*Math.sin(this.yaw),rz=-x*Math.sin(this.yaw)+z*Math.cos(this.yaw);x=rx;z=rz;}
      const len=Math.hypot(x,z);this.walking=len>.08;if(!this.walking){p.y=0;return;}const speed=(this.running||this.keys.shift?6.8:4.5)*dt/Math.max(1,len),next=root.GameExplore3D.slide(p,x*speed,z*speed,this.blockers),moved=Math.hypot(next.x-p.x,next.z-p.z);p.x=next.x;p.z=next.z;this.walking=moved>.0005;const angle=Math.atan2(-x,-z),delta=Math.atan2(Math.sin(angle-this.hero.rotation.y),Math.cos(angle-this.hero.rotation.y));this.hero.rotation.y+=delta*(1-Math.exp(-12*dt));p.y=this.reduced?0:Math.abs(Math.sin(this.t*(this.running?15:11)))*.065;
    }
    animateActors(dt){
      const free=!this.panel,far=this.distanceToFoe()>4.6;
      if(!this.reduced&&free){
        for(const [g,home] of this.actorHomes){if(g===this.foe&&far&&this.stage<this.o.questions.length){const radius=this.foeId==='ape'?3.8:this.foeId==='snake'?.28:.18,desired={x:home.x+Math.sin(this.t*.65)*radius,z:home.z+Math.cos(this.t*.55)*radius*.6},dx=desired.x-g.position.x,dz=desired.z-g.position.z,len=Math.hypot(dx,dz),speed=Math.min(1,dt*(this.foeId==='ape'?2.2:.5)/Math.max(.001,len)),next=root.GameExplore3D.slide(g.position,dx*speed,dz*speed,this.blockers);g.position.x=next.x;g.position.z=next.z;}if(g===this.king)g.position.y=home.y+Math.sin(this.t*1.8)*.07;}
        (this.residents||[]).forEach((g,i)=>{const h=this.actorHomes.get(g);g.position.x=h.x+Math.sin(this.t*.45+i)*.42;g.position.z=h.z+Math.cos(this.t*.38+i)*.28;});
      }
      const goal=this.goal;if(goal){goal.x=this.foe.position.x;goal.z=this.foe.position.z;goal.sprite.position.x=goal.x;goal.sprite.position.z=goal.z;this.marker.position.set(goal.x,.015,goal.z);}
      this.contactRing.position.set(this.foe.position.x,.07,this.foe.position.z);this.contactRing.material.opacity=this.reduced?.65:.55+Math.sin(this.t*2.6)*.12;
      if(!this.reduced&&free)for(const [i,g] of [this.hero,...this.actorHomes.keys()].entries()){if(!g?.userData?.paperSprite||(g===this.snake&&this.battleFinished))continue;const u=g.userData,wave=Math.sin(this.t*(g===this.hero&&this.walking?10:2)+i);u.paperSprite.scale.set(u.paperWidth*(1-wave*.006),u.paperHeight*(1+wave*.012),1);u.paperSprite.material.rotation=wave*(g===this.hero&&this.walking?.035:.014);}
    }
    updateCamera(dt){
      if(this.panel&&this.cameraReady)return;const p=this.hero.position,blend=this.reduced?1:1-Math.exp(-8*dt);this.cameraFocus.lerp(new THREE.Vector3(p.x-Math.sin(this.yaw)*2,1.25,p.z-Math.cos(this.yaw)*2),blend);this.renderYaw+=Math.atan2(Math.sin(this.yaw-this.renderYaw),Math.cos(this.yaw-this.renderYaw))*blend;const d=this.distance*this.zoom,h=Math.cos(this.pitch)*d,at=this.cameraFocus,desired=new THREE.Vector3(at.x+Math.sin(this.renderYaw)*h,at.y+Math.sin(this.pitch)*d,at.z+Math.cos(this.renderYaw)*h);if(!this.cameraReady)this.camera.position.copy(desired);else this.camera.position.lerp(desired,blend);this.camera.lookAt(at);this.cameraReady=true;
    }
    frame(now){
      if(this.disposed)return;const dt=Math.min(.05,Math.max(0,(now-this.last)/1000));this.last=now;if(!document.hidden){if(!this.panel){this.t+=dt;this.move(dt);}this.animateActors(dt);for(const wind of this.windUniforms||[]){wind.time.value=this.t;wind.strength.value=this.reduced?0:1;}if(!this.panel)this.checkContact();this.updateCamera(dt);if(!this.reduced&&!this.panel){this.markerGem.position.y=2.7+Math.sin(this.t*2)*.14;this.markerGem.rotation.y=this.t*.6;this.sparkles.forEach((s,i)=>s.position.y=.5+(i%7)*.45+Math.sin(this.t+i)*.12);}this.destinationMarker.visible=!!this.target;this.drawRoute();this.updateNear();this.renderer.render(this.scene,this.camera);}this.raf=requestAnimationFrame(this.frame);
    }
    destroy(){
      if(this.disposed)return;this.disposed=true;cancelAnimationFrame(this.raf);clearTimeout(this.noticeTimer);this.listeners.forEach(fn=>fn());const textures=new Set(),geometries=new Set(),materials=new Set();this.scene?.traverse(obj=>{if(obj.geometry)geometries.add(obj.geometry);if(obj.material)for(const m of Array.isArray(obj.material)?obj.material:[obj.material]){materials.add(m);if(m.map)textures.add(m.map);}});textures.forEach(t=>t.dispose());geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());this.renderer?.dispose();this.renderer?.forceContextLoss();this.host.remove();document.body.classList.remove('in-3d');this.background?.forEach(({el,inert})=>el.inert=inert);this.prevFocus?.isConnected&&this.prevFocus.focus({preventScroll:true});
    }
  }
  root.Special3D={definitions,has:id=>!!definitions[id],open(opts){if(active)return true;try{active=new Encounter(opts);return true;}catch(e){console.warn('3D場景無法啟動',e);return false;}},get active(){return active;}};
})(globalThis);
