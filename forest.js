// Model and deterministic world generation. Units are world pixels and seconds.
(function (root) {
  'use strict';
  const W=2280, H=1480, DAY=96, PERIOD=156, REACH=92, MAX_FUEL=200;
  const names = {tree:'松树',rock:'岩石',bush:'浆果丛',crate:'旧巡林箱',fire:'营火',trap:'木刺阵',beacon:'信标',wood:'木材',stone:'石料',berry:'浆果',lens:'透镜',spear:'石矛',meal:'热果汤'};
  const recipes = {
    fire:{wood:4,stone:2},trap:{wood:2,stone:1},beacon:{wood:8,stone:6,lens:1},
    spear:{wood:3,stone:3},meal:{berry:2,wood:1}
  };
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const river=y=>1240+175*Math.sin((y-745)/206)+34*Math.sin((y-710)/95);
  const bank=y=>72+6*Math.cos(y/44)+4*Math.cos(y/11);
  const bridges=[315,760];
  const onBridge=y=>bridges.some(yy=>Math.abs(y-yy)<40);
  const water=(x,y)=>Math.abs(x-river(y))<bank(y);
  const walkable=(x,y)=> x>24&&x<W-24&&y>36&&y<H-27&&(!water(x,y)||onBridge(y));
  const trail=x=>755+42*Math.sin((x-1250)/195)+35*Math.sin((x-1250)/88);
  // Work out a route once per click. Links are checked against the actual
  // banks, so long clicks and minimap travel use the same two bridges.
  function clear(a,b){
    const steps=Math.max(1,Math.ceil(dist(a,b)/4));
    for(let i=1;i<=steps;i++){
      const t=i/steps;
      if(!walkable(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t))return false;
    }
    return true;
  }
  function route(from,to){
    if(!walkable(to.x,to.y))return null;
    if(clear(from,to))return [];
    const step=34, columns=Math.floor((W-25)/step), rows=Math.floor((H-28)/step);
    const seen=new Set(), queue=[];
    const add=(i,j,prev)=>{
      const key=j*columns+i;
      if(i<1||j<2||i>columns||j>rows||seen.has(key))return;
      const n={x:i*step,y:j*step,i,j,prev};
      if(clear(prev,n)){queue.push(n);seen.add(key)}
    };
    const x=Math.round(from.x/step),y=Math.round(from.y/step);
    for(let i=x-2;i<=x+2;i++)for(let j=y-2;j<=y+2;j++)add(i,j,from);
    let last;
    for(let index=0;index<queue.length;index++){
      const v=queue[index];
      if(dist(v,to)<90&&clear(v,to)){last=v;break}
      add(v.i-1,v.j,v);add(v.i+1,v.j,v);add(v.i,v.j-1,v);add(v.i,v.j+1,v);
    }
    if(!last)return null;
    const result=[];
    let next=to;
    while(last!==from){
      if(!clear(last.prev,next)){result.unshift({x:last.x,y:last.y});next=last}
      last=last.prev;
    }
    return result;
  }
  function rng(seed) {
    let value=seed;
    return ()=>((value=Math.imul(value,1664525)+1013904223>>>0)/4294967296);
  }
  function create(seed) {
    const rand=rng(seed), nodes=[];
    const player={x:822,y:756,face:1,hp:100,food:91,spear:false};
    const add=(kind,x,y,size=1)=>nodes.push({
      x:Math.round(x),y:Math.round(y),kind,variant:rand()*999,size,
      hp:kind==='tree'?3:kind==='rock'?2:1, shake:0, regen:0
    });
    add('crate',1780,584);add('tree',751,740,1.07);add('tree',937,640,1.14);
    add('tree',682,667,.96);add('tree',575,772,1.1);add('tree',651,885,1);
    add('tree',852,955,.96);add('tree',1010,947,1.18);add('tree',888,507,1);
    add('rock',955,793,.98);add('rock',600,916,1.1);add('rock',1050,653,.9);
    add('bush',858,603,.96);add('bush',735,895,1.1);add('bush',524,686,.95);
    for(let i=0;i<1300;i++) {
      const x=34+rand()*(W-68), y=65+rand()*(H-108);
      if(dist({x,y},player)<282 || Math.abs(y-trail(x))<49 || Math.abs(x-river(y))<bank(y)+39)continue;
      if(nodes.some(n=>dist({x,y},n)<(n.kind==='crate'?144:72))) continue;
      const r=rand(); add(r<.69?'tree':r<.86?'rock':'bush',x,y,.73+rand()*.52);
    }
    return {
      seed, nodes:nodes.filter(n=>!bridges.some(y=>Math.abs(n.x-river(y))<200&&n.y-y>=-46&&n.y-y<138)),
      player, buildings:[], wolves:[], inventory:{wood:0,stone:0,berry:0,lens:0},
      time:0, kills:0, cool:0, swing:0, hit:0, flash:0, nextWolf:DAY+2,
      events:[],rngState:seed, phase:'play'
    };
  }
  class Forest {
    constructor(seed=721, restored=null){
      Object.assign(this,restored||create(seed));this.events=[];
    }
    serialize(){
      return JSON.stringify({...this,events:[]});
    }
    static restore(json){
      const v=JSON.parse(json);
      if(!v || !Array.isArray(v.nodes)||!v.player||!Number.isFinite(v.time)||!v.inventory||!Array.isArray(v.buildings)) throw Error('Invalid save');
      return new Forest(v.seed,v);
    }
    random(){
      this.rngState=Math.imul(this.rngState,1664525)+1013904223>>>0;
      return this.rngState/4294967296;
    }
    get day(){return 1+Math.floor(this.time/PERIOD)}
    get night(){return this.time%PERIOD>=DAY}
    get remaining(){return (this.night?PERIOD:DAY)-this.time%PERIOD}
    get fire(){return this.buildings.find(n=>n.kind==='fire')}
    get beacon(){return this.buildings.find(n=>n.kind==='beacon')}
    get lit(){return this.fire?.fuel>0}
    get radius(){return this.lit?112+Math.min(42,this.fire.fuel*.65):0}
    get safe(){return this.lit && dist(this.player,this.fire)<this.radius-20}
    get goal(){
      if (!this.fire)return ['搭建营火','收集木材和石料，选址点火','fire'];
      if (!this.lit)return ['重新点火','靠近营火，消耗 1 木材添柴','fire'];
      if (!this.inventory.lens&&!this.beacon)return ['寻找透镜','过桥向东北走，开启巡林箱','crate'];
      if (!this.beacon)return ['搭建信标','在营火附近架设信标','beacon'];
      if (this.day===1||this.night)return ['守到天亮','及时添柴，留在火光内避开狼群','fire'];
      return ['发出求救信号','靠近信标互动，等待救援','beacon'];
    }
    emit(type,text='',where=this.player){this.events.push({type,text,x:where.x,y:where.y});}
    nearest(list,range=REACH,center=this.player) {
      let best=null;
      for (const n of list){
        if(n.hp<=0)continue;
        const d=dist(n,center);
        if(d<=range){best=n;range=d;}
      }
      return best;
    }
    get nearby(){return this.nearest([...this.nodes,...this.buildings]);}
    inventoryMessage(item,amount,pos) {
      this.inventory[item]+=amount;
      this.emit('loot',names[item]+' +'+amount,pos);
    }
    interact(node=this.nearby){
      if(this.phase!=='play'||this.cool>0)return false;
      if(!node || node.hp<=0 || dist(node,this.player)>REACH)return false;
      const n=node,p=this.player;
      p.face=Math.sign(n.x-p.x)||p.face;
      this.cool=.36;
      if(n.kind==='trap'){
        this.inventory.wood+=1; n.hp=0;
        this.emit('loot','回收木材 +1',n);return true;
      }
      if(n.kind==='fire'){
        if(n.fuel>MAX_FUEL-1)return this.warn('柴火已满');
        if(!this.inventory.wood)return this.warn('还缺 1 木材');
        this.inventory.wood--; n.fuel=Math.min(MAX_FUEL,n.fuel+55);
        this.emit('build','添柴 · 余火 '+Math.ceil(n.fuel)+' 秒',n);return true;
      }
      if(n.kind==='beacon'){
        if(!this.lit)return this.warn('先给营火添柴');
        if(this.day===1||this.night)return this.warn('等到第二天白昼再发报');
        this.phase='won';this.emit('win');return true;
      }
      this.swing=.26; n.shake=.22; n.hp--;
      if(n.kind==='crate'){
        this.inventoryMessage('lens',1,n);
        this.emit('tip','带着透镜返回营火，搭建信标');return true;
      }
      if(n.kind==='bush'){
        this.inventoryMessage('berry',3,n); n.regen=this.time+85;
      }else if(!n.hp){
        const tree=n.kind==='tree';
        this.inventoryMessage(tree?'wood':'stone',tree?4:3,n);
        n.regen=this.time+(tree?155:185);
      }else this.emit('chop',n.kind==='tree'?'木屑':'碎石',n);
      return true;
    }
    warn(text){this.emit('tip',text);return false}
    missing(kind){
      if(kind==='spear'&&this.player.spear)return '已装备石矛';
      if(kind==='fire'&&this.fire)return '已有营火，靠近它可添柴';
      if(kind==='beacon'&&this.beacon)return '信标已就位';
      if(kind==='beacon'&&!this.fire)return '先建一处营火';
      if(kind==='meal'&&(!this.lit||dist(this.fire,this.player)>REACH))return '靠近燃烧的营火烹饪';
      const lack=[];
      for (const [k,n] of Object.entries(recipes[kind])){
        const d=n-this.inventory[k];if(d>0)lack.push(d+' '+names[k]);
      }
      return lack.length?'还缺 '+lack.join('、'):'';
    }
    spend(kind){for(const [k,n] of Object.entries(recipes[kind]))this.inventory[k]-=n;}
    positionError(kind,x,y){
      const v={x,y};
      if(dist(this.player,v)>168)return '离得太远';
      if(dist(this.player,v)<30)return '离自己太近';
      if(!walkable(x,y)||Math.abs(x-river(y))<bank(y)+38)return '请放在河岸外的平地';
      if(kind==='beacon' && (!this.fire||dist(v,this.fire)>225))return '信标需位于营火周围的虚线内';
      if(this.nearest(this.nodes,51,v)||this.nearest(this.buildings,64,v))return '这里已有物体';
      return '';
    }
    build(kind,x,y){
      if(this.phase!=='play'||!['fire','trap','beacon'].includes(kind))return false;
      const err=this.missing(kind)||this.positionError(kind,x,y);
      if(err)return this.warn(err);
      this.spend(kind);
      const site={x:Math.round(x),y:Math.round(y),kind,hp:kind==='trap'?4:100,fuel:kind==='fire'?105:0};
      this.buildings.push(site);
      this.emit('build',names[kind]+'已建成',site);return true;
    }
    craft(kind){
      if(this.phase!=='play'||!['spear','meal'].includes(kind))return false;
      const m=this.missing(kind); if(m)return this.warn(m);
      this.spend(kind);
      if(kind==='spear')this.player.spear=true;
      else this.recover(55,28);
      this.emit('build',kind==='spear'?'已装备石矛':'热果汤 · 饱食 +55，生命 +28');return true;
    }
    recover(food,hp){
      this.player.food=Math.min(100,this.player.food+food);
      this.player.hp=Math.min(100,this.player.hp+hp);
    }
    eat(){
      if(this.phase!=='play')return false;
      if(!this.inventory.berry)return this.warn('采集红色浆果丛补充食物');
      if(this.player.food>=100&&this.player.hp>=100)return this.warn('饱食和生命已满');
      this.inventory.berry--;this.recover(18,4);this.emit('loot','饱食 +18 · 生命 +4');return true;
    }
    attack(){
      if(this.phase!=='play'||this.cool>0)return false;
      const p=this.player, range=p.spear?128:88;
      this.cool=p.spear?.34:.41;this.swing=.3;
      const near=this.nearest(this.wolves,range);
      if(near)p.face=Math.sign(near.x-p.x)||p.face;
      this.emit('swing');
      for(const w of this.wolves) {
        const distance=dist(w,p);
        if(distance>range||w.hp<=0)continue;
        this.hurtWolf(w,p.spear?36:19);
        const a=Math.atan2(w.y-p.y,w.x-p.x);
        this.move(w,Math.cos(a)*37,Math.sin(a)*37);
      }
      return true;
    }
    hurtWolf(w,amount){
      w.hp-=amount;w.stun=.36;
      this.emit('hit','−'+amount,w);
      if(w.hp<=0){
        this.kills++;
        this.inventory.berry+=1;this.emit('tip','击退灰狼，拾获浆果 ×1');
      }
    }
    move(n,dx,dy){
      if(walkable(n.x+dx,n.y+dy)){n.x+=dx;n.y+=dy;return true}
      if(walkable(n.x+dx,n.y)){n.x+=dx;return true}
      if(walkable(n.x,n.y+dy)){n.y+=dy;return true}
      return false;
    }
    spawnWolf(){
      const p=this.player;
      for(let i=0;i<24;i++){
        const a=this.random()*Math.PI*2;
        const x=p.x+Math.cos(a)*460, y=p.y+Math.sin(a)*430;
        if(!walkable(x,y)||(x-river(y))*(p.x-river(p.y))<0)continue;
        this.wolves.push({x,y,face:1,hp:68,stun:0,cool:0,pace:57+this.random()*12,seed:this.random()*12});
        return;
      }
    }
    hitPlayer(amount) {
      if(this.hit>0)return;
      this.player.hp=Math.max(0,this.player.hp-amount);
      this.hit=.75;this.flash=.37;
      this.emit('damage','−'+amount);
    }
    updateWolves(dt){
      if(!this.night){this.wolves.length=0;return;}
      if(this.time>this.nextWolf&&this.wolves.length<5){
        this.spawnWolf();this.nextWolf=this.time+10;
      }
      const p=this.player,f=this.fire;
      for(const w of this.wolves){
        w.cool-=dt;w.stun-=dt;
        if(w.hp<=0||w.stun>0)continue;
        let dx=p.x-w.x,dy=p.y-w.y;
        const d=dist(p,w);
        let dir=Math.atan2(dy,dx);
        const afraid=this.lit&&dist(f,w)<this.radius;
        if(afraid)dir=Math.atan2(w.y-f.y,w.x-f.x)+.9*Math.sin(w.seed);
        if(d<43&&!afraid&&!this.safe){
          if(w.cool<=0){this.hitPlayer(13);w.cool=1.5;}
          continue;
        }
        const speed=w.pace*dt*(afraid?1.42:1);
        w.face=Math.sign(Math.cos(dir))||1;
        this.move(w,Math.cos(dir)*speed,Math.sin(dir)*speed);
        const trap=this.nearest(this.buildings.filter(b=>b.kind==='trap'),43,w);
        if(trap){this.hurtWolf(w,36);trap.hp--;}
      }
      this.wolves=this.wolves.filter(w=>w.hp>0);
    }
    tick(dt,dx=0,dy=0){
      if(this.phase!=='play')return;
      dt=clamp(dt,0,.1);
      const p=this.player, wasNight=this.night;
      this.time+=dt;
      if(wasNight!==this.night){
        this.emit('tip',this.night?'夜幕降临，狼群将至！火光可以驱狼':'天亮了，狼群退入山林');
        if(this.night)this.nextWolf=this.time+2;
      }
      this.cool=Math.max(0,this.cool-dt);this.hit=Math.max(0,this.hit-dt);
      this.flash=Math.max(0,this.flash-dt);this.swing=Math.max(0,this.swing-dt);
      const mag=Math.hypot(dx,dy);
      if(mag>0){
        if(Math.abs(dx)>.01)p.face=Math.sign(dx);
        this.move(p,dx/mag*dt*184,dy/mag*dt*184);
      }
      for(const n of this.nodes){
        if(n.shake>0)n.shake-=dt;
        if(n.regen&&n.regen<this.time&&!this.nearest(this.buildings,60,n)){
          n.regen=0;n.hp=n.kind==='tree'?3:n.kind==='rock'?2:1;
        }
      }
      if(this.lit){
        const f=this.fire; f.fuel=Math.max(0,f.fuel-dt);
        if (f.fuel<24 && f.fuel+dt>=24)this.emit('tip','火势将熄，靠近营火添柴');
        if(!f.fuel)this.emit('tip','营火熄灭！用 1 木材重新点燃');
      }
      this.buildings=this.buildings.filter(b=>b.hp>0);
      p.food=Math.max(0,p.food-dt*(mag>0?.58:.44));
      if(p.food===0)p.hp=Math.max(0,p.hp-dt*3.4);
      this.updateWolves(dt);
      if(p.hp<=0){this.phase='lost';this.emit('lose');}
    }
  }
  const api={W,H,DAY,PERIOD,REACH,Forest,names,recipes,dist,clamp,river,bank,bridges,walkable,water,trail,rng,route};
  root.PineWorld=api;
  if(typeof module!=='undefined')module.exports=api;
})(globalThis);
