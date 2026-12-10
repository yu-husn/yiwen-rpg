(function(root){
  'use strict';
  const W=1120,H=700;
  const scenes=[
    {key:'taotie',name:'饕餮',color:'#9caa88',theme:'gate'},
    {key:'dragon',name:'龍紋守護者',color:'#92b7aa',theme:'river'},
    {key:'qilin',name:'麒麟',color:'#b4ba95',theme:'field'},
    {key:'ape',name:'白耳猩猩',color:'#78968a',theme:'forest'},
    {key:'father',name:'河上翁',color:'#839ba3',theme:'abyss'},
    {key:'mouse',name:'衣冠怪鼠',color:'#b3a68c',theme:'hall'},
    {key:'daoMaster',name:'自外入者',color:'#a5b092',theme:'alchemy'},
    {key:'liji',name:'李寄',color:'#8caa88',theme:'snake'},
    {key:'shaman',name:'鬼國巫者',color:'#7e98a6',theme:'ghost'},
    {key:'bird',name:'王次仲',color:'#b5bca9',theme:'peak'},
    {key:'weaver',name:'織女',color:'#c6b6ae',theme:'cloud'},
  ];
  class RpgWorld {
    constructor(host,api){
      this.api=api;this.scene=null;this.touch={x:0,y:0};this.nearest=null;
      const owner=this;
      class Landscape extends Phaser.Scene{
        constructor(){super('landscape');}
        preload(){for(const group of ['scenes','tokens','props','creatures'])for(const [id,art] of Object.entries(GAME_MAP_ART[group]))this.load.image('paper-'+group+'-'+id,art.data);for(const gender of ['male','female'])this.load.image(gender,GameArt.playerTexture(gender)?.data||GameArt.svgUrl(GameArt.student(gender)));}
        create(){
          owner.scene=this;this.target=null;this.entities=[];this.cursor=this.input.keyboard.createCursorKeys();this.keys=this.input.keyboard.addKeys('W,A,S,D,E,SPACE');
          this.input.on('pointerdown',p=>{if(!api.canMove())return;const wp=this.cameras.main.getWorldPoint(p.x,p.y);const candidates=this.entities.map(e=>{const a=e.actor,hit=a&&Math.abs(wp.x-e.x)<a.width/2+12&&wp.y>e.y-a.height-20&&wp.y<e.y+72;return {...e,d:hit?.1:a?2:Phaser.Math.Distance.Between(wp.x,wp.y,e.x,e.y-45)/(e.radius||75)};}).filter(e=>e.d<1).sort((a,b)=>a.d-b.d);if(candidates.length)owner.approach(candidates[0].kind);else this.target={x:Phaser.Math.Clamp(wp.x,100,1040),y:Phaser.Math.Clamp(wp.y,345,658)};});
          this.scale.on('resize',()=>owner.resizeCamera());
          this.input.keyboard.on('keydown-E',()=>{if(api.canMove())owner.interact()});this.input.keyboard.on('keydown-SPACE',()=>{if(api.canMove())owner.interact()});
          api.onReady(owner);
        }
        update(time,delta){
          if(!this.player)return;
          if(!api.canMove()){this.player.sprite.y=this.player.idleY;return;}
          owner.animateCreatures(Math.min(delta,60)/1000);
          let dx=(this.keys.D.isDown||this.cursor.right.isDown?1:0)-(this.keys.A.isDown||this.cursor.left.isDown?1:0)+owner.touch.x;
          let dy=(this.keys.S.isDown||this.cursor.down.isDown?1:0)-(this.keys.W.isDown||this.cursor.up.isDown?1:0)+owner.touch.y;
          if(dx||dy)this.target=null;
          if(!dx&&!dy&&this.target){dx=this.target.x-this.player.x;dy=this.target.y-this.player.y;const len=Math.hypot(dx,dy);if(len<7){const action=this.target.action;this.target=null;if(action)api.interact(action);dx=dy=0;}}
          const len=Math.hypot(dx,dy);if(len){const speed=Math.min(delta,40)*.19;this.player.x=Phaser.Math.Clamp(this.player.x+dx/len*speed,85,1040);this.player.y=Phaser.Math.Clamp(this.player.y+dy/len*speed,345,661);this.player.sprite.y=this.player.idleY+Math.sin(time*.016)*2.4;if(dx)this.player.sprite.setFlipX(dx<0);}else this.player.sprite.y=this.player.idleY;
          this.player.setDepth(this.player.y);
          const ent=this.entities.map(e=>({...e,d:Phaser.Math.Distance.Between(this.player.x,this.player.y,e.x,e.y)})).filter(e=>e.d<160).sort((a,b)=>a.d-b.d)[0];const key=ent?.kind||null;if(key!==owner.nearest){owner.nearest=key;api.onNear(key);}
        }
      }
      this.game=new Phaser.Game({type:Phaser.CANVAS,parent:host,width:W,height:H,backgroundColor:'#243f36',antialias:true,banner:false,scale:{mode:Phaser.Scale.RESIZE,autoCenter:Phaser.Scale.CENTER_BOTH},scene:Landscape,render:{roundPixels:true},audio:{noAudio:true}});
    }
    draw(index,person,state){
      const s=this.scene;if(!s)return;this.nearest=null;s.tweens.killAll();s.children.removeAll(true);s.target=null;
      const chapter=GAME_CONTENT.chapters[index],cfg=scenes[chapter.legacy_world_index];this.chapterId=chapter.id;this.creatureActors=[];this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
      s.add.image(W/2,H/2,'paper-scenes-'+chapter.id).setDisplaySize(W,H).setDepth(-10);
      const plaque=(x,y,title,caption)=>{
        const titleText=s.add.text(0,0,title,{fontFamily:'Microsoft JhengHei, sans-serif',fontSize:'20px',fontStyle:'bold',color:'#354c3d'}).setOrigin(.5);
        const captionText=s.add.text(0,25,caption,{fontFamily:'Microsoft JhengHei, sans-serif',fontSize:'12px',fontStyle:'bold',color:'#8a7147'}).setOrigin(.5);
        const width=Math.max(150,titleText.width+34,captionText.width+30),back=s.add.graphics();
        back.fillStyle(0x463a21,.13);back.fillRoundedRect(-width/2+2,-22+4,width,65,10);
        back.fillStyle(0xfff9e9,.97);back.fillRoundedRect(-width/2,-22,width,65,10);
        back.lineStyle(1.3,0xb89c61,.85);back.strokeRoundedRect(-width/2,-22,width,65,10);
        back.lineStyle(1,0xd9c797,.9);back.lineBetween(-width/2+12,15,width/2-12,15);
        const g=s.add.container(x,y,[back,titleText,captionText]).setDepth(1100);g.caption=captionText;return g;
      };
      const standee=(x,y,key,height,art)=>{
        const shadow=s.add.ellipse(0,2,height*.58,height*.085,0x5c4b30,.15);
        const ratio=art.width/art.height,im=s.add.image(0,-height/2,key).setDisplaySize(height*ratio,height);
        const g=s.add.container(x,y,[shadow,im]).setDepth(y);g.sprite=im;g.idleY=im.y;return g;
      };
      const creature=(id,x,y,height,kind,caption)=>{
        const art=GAME_MAP_ART.creatures[id],view=standee(x,y,'paper-creatures-'+id,height,art);
        view.sprite.setOrigin(.5,1).setPosition(0,0);view.idleY=0;
        const actor={id,kind,view,x,y,homeX:x,homeY:y,height,width:height*art.width/art.height,clock:0,roam:['qilin','ape','mouse','dog','donkey'].includes(id)?28:id==='bird'?38:id==='dragon'?14:0,label:plaque(x,y+30,art.label,caption),locked:false};
        view.list[0].setDisplaySize(actor.width*.65,Math.max(9,height*.065));this.creatureActors.push(actor);return actor;
      };
      const npcX=chapter.id==='C08'?665:745,npcY=cfg.key==='bird'?390:chapter.id==='C08'?480:446;
      let mainActor;
      if(GAME_MAP_ART.creatures[cfg.key]){mainActor=creature(cfg.key,npcX,npcY,cfg.key==='qilin'?220:cfg.key==='bird'?180:205,'npc','直接對戰');this.npc=mainActor.view;this.npcLabel=mainActor.label;}
      else{this.npc=standee(npcX,npcY,'paper-tokens-'+chapter.id,155,GAME_MAP_ART.tokens[chapter.id]);this.npcLabel=plaque(npcX,npcY+29,cfg.name,'直接對戰');}
      this.book=standee(430,490,'paper-props-reading',139,GAME_MAP_ART.props.reading);
      plaque(430,516,'圖鑑書台','神怪與動植物見聞');
      this.shop=standee(555,610,'paper-props-shop',156,GAME_MAP_ART.props.shop);
      plaque(555,640,'旅途商店','回神露 · 護心盾');
      this.portal=standee(1000,394,'paper-props-portal',160,GAME_MAP_ART.props.portal);
      this.portalLabel=plaque(1000,424,'下一則異聞','完成本關題目後開啟');
      s.entities=[{kind:'npc',x:npcX,y:npcY,radius:112,actor:mainActor},{kind:'book',x:430,y:490,radius:76},{kind:'shop',x:555,y:610,radius:83},{kind:'portal',x:1000,y:394,radius:85}];
      const companions={C05:[['blackdragon',770,315,155]],C07:[['donkey',820,593,145]],C08:[['snake',800,325,160],['dog',845,580,100]]};
      for(const [id,x,y,h] of companions[chapter.id]||[]){const actor=creature(id,x,y,h,'creature:'+id,'靠近觀察');s.entities.push({kind:actor.kind,x,y,radius:90,actor});}
      for(const [kind,x,y] of [['west',260,391],['east',916,586]]){
        if(state.collected.includes(chapter.id+':'+kind))continue;
        const shade=s.add.ellipse(x+2,y+4,28,10,0x7d6234,.12).setDepth(y-1);
        const halo=s.add.circle(x,y-18,25,0xf3d99a,.16).setStrokeStyle(1,0xe7c27b,.5).setDepth(y-1);
        const label=s.add.text(x,y+15,'獎勵光點 +1',{fontFamily:'Microsoft JhengHei, sans-serif',fontSize:'16px',fontStyle:'bold',color:'#68512b',backgroundColor:'#fff6dfed',padding:{x:7,y:4}}).setOrigin(.5).setDepth(1090);
        const g=s.add.star(x,y-18,4,6,17,0xd5b26c).setStrokeStyle(2,0xffedba).setDepth(y);g.kind=kind;g.paperShadow=shade;
        g.paperHalo=halo;g.paperLabel=label;
        s.entities.push({kind,x,y,radius:42,view:g});
        if(!matchMedia('(prefers-reduced-motion: reduce)').matches)s.tweens.add({targets:g,y:y-25,duration:1800,yoyo:true,repeat:-1,ease:'Sine.easeInOut'});
      }
      const playerArt=GameArt.playerTexture(person.gender);
      this.player=standee(state.position?.x||260,state.position?.y||570,person.gender,104,playerArt||{width:240,height:240});s.player=this.player;
      this.nameLabel=s.add.text(0,-116,person.name,{fontFamily:'Microsoft JhengHei, sans-serif',fontSize:'17px',fontStyle:'bold',color:'#3c503e',backgroundColor:'#fff6dfed',padding:{x:10,y:5}}).setOrigin(.5);this.player.add(this.nameLabel);
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)for(let j=0;j<12;j++){
        const p=s.add.circle(85+j*87,305+(j%3)*87,1.6,0xb9914d,.42).setDepth(10);
        s.tweens.add({targets:p,y:p.y-20,alpha:.08,duration:2400+j*80,yoyo:true,repeat:-1});
      }
      this.sync(state,index);this.resizeCamera();s.cameras.main.fadeIn(400,236,226,205);this.api.onNear(null);
    }
    animateCreatures(dt){
      for(const a of this.creatureActors||[]){
        a.clock+=dt;const p=this.player,d=Math.hypot(p.x-a.x,p.y-a.y),target=this.scene.target;
        if(a.locked&&d>230&&target?.action!==a.kind)a.locked=false;
        const moving=!this.reduced&&!a.locked&&d>170&&a.roam>0;
        if(moving){const next=a.homeX+Math.sin(a.clock*.52)*a.roam,step=Math.max(-dt*22,Math.min(dt*22,next-a.x));a.x+=step;if(Math.abs(step)>.025)a.view.sprite.setFlipX(step>0?['ape','qilin','dog','donkey'].includes(a.id):!['ape','qilin','dog','donkey'].includes(a.id));}
        const wave=this.reduced?0:Math.sin(a.clock*(a.id==='blackdragon'?1.3:2.1));
        const fly=['dragon','bird'].includes(a.id),bob=this.reduced?0:fly?Math.sin(a.clock*1.8)*8:moving?-Math.abs(Math.sin(a.clock*6))*3:0;
        a.view.setPosition(a.x,a.y);a.view.setDepth(a.y);a.view.sprite.setDisplaySize(a.width*(1-wave*.005),a.height*(1+wave*.013));a.view.sprite.y=bob;
        a.view.sprite.setAngle(this.reduced?0:fly?Math.sin(a.clock*1.7)*2:moving?Math.sin(a.clock*6)*1.1:wave*.4);
        a.label.setPosition(a.x,a.y+30);
        const e=this.scene.entities.find(e=>e.actor===a);if(e){e.x=a.x;e.y=a.y;}
      }
    }
    resizeCamera(){
      if(!this.scene||!this.player)return;const s=this.scene,cam=s.cameras.main,w=s.scale.width,h=s.scale.height;
      cam.setViewport(0,0,w,h);cam.setBounds(0,0,W,H);cam.setBackgroundColor('#e9dfcb');
      if(w/h>=1.15){const zoom=Math.min(w/W,h/H),px=(w/zoom-W)/2,py=(h/zoom-H)/2;cam.stopFollow();cam.setZoom(zoom);cam.setBounds(-px,-py,W+px*2,H+py*2);cam.centerOn(W/2,H/2);}
      else{cam.setZoom(Math.max(w/W,h/H));cam.startFollow(this.player,true,.14,.14);cam.centerOn(this.player.x,this.player.y);}
    }
    sync(state,index){
      if(!this.scene||!this.portal)return;const chapter=GAME_CONTENT.chapters[index],done=state.claimed.includes(chapter.id);
      this.portal.sprite.setAlpha(done?1:.5);this.portalLabel.caption.setText(done?'已開啟 · 前往下一關':'完成本關題目後開啟');
      this.npcLabel.caption.setText(done?'本章已完成':chapter.q.every(id=>state.answered.includes(id))?'領取故事書頁與信物':'直接對戰');
      for(const ent of [...this.scene.entities])if(['east','west'].includes(ent.kind)&&state.collected.includes(chapter.id+':'+ent.kind)){
        ent.view.paperShadow?.destroy();ent.view.paperHalo?.destroy();ent.view.paperLabel?.destroy();ent.view.destroy();this.scene.entities=this.scene.entities.filter(e=>e!==ent);
      }
    }
    approach(kind){const ent=this.scene?.entities.find(e=>e.kind===kind);if(!ent)return;if(ent.actor)ent.actor.locked=true;this.scene.target={x:ent.x-58,y:Math.max(350,Math.min(650,ent.y+68)),action:kind};}
    interact(){if(this.nearest)this.api.interact(this.nearest);else this.approach('npc');}
    pulse(){if(!this.scene)return;const t=this.scene.add.circle(this.player.x,this.player.y-30,12,0xead48a,.5).setDepth(1000);this.scene.tweens.add({targets:t,scale:6,alpha:0,duration:600,onComplete:()=>t.destroy()});}
  }
  root.RpgWorld=RpgWorld;root.WorldScenes=GAME_CONTENT.chapters.map(c=>scenes[c.legacy_world_index]);
})(globalThis);
