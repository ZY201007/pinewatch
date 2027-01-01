(function(){
  'use strict';
  const {Forest,names,dist,recipes,walkable,W,H,route}=PineWorld;
  const {Painter,icon}=PineArt, $=id=>document.getElementById(id);
  const screen=$('forest'), panel=$('dialog'), keys=new Set(), items=['wood','stone','berry','lens'];
  const icons={
    heart:'M12 21 3 12C-3 5 6-1 12 6 18-1 27 5 21 12Z',
    food:'M12 8C2 2 1 12 5 19Q8 24 12 21Q18 24 20 17Q24 3 12 8M12 6Q10 1 5 2Q7 6 12 6M12 6 15 2',
    flag:'M4 22V3Q8 1 13 3T21 3L18 8 21 13Q18 15 13 13T4 13',
    sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0Z',
    moon:'M21 14A9 9 0 0 1 10 3 9.4 9.4 0 1 0 21 14Z',
    pause:'M8 5v14M16 5v14',
    sound:'M10 4 5 9H2v6h3l5 5zM15 8q5 4 0 8M18 4q9 8 0 16',
    mute:'M10 4 5 9H2v6h3l5 5zM15 8l7 8m0-8-7 8',
    book:'M12 6C8 3 5 3 2 4v15c4-1 7-1 10 2 3-3 6-3 10-2V4c-3-1-6-1-10 2v15',
    sword:'M3 21 9 15M4 12l8 8M7 14 17 3l5-1-1 5-11 10',
    hand:'M8 20Q5 17 3 12Q3 9 6 11l2 2V5q0-3 3-1v7-9q3-2 3 1v8-7q3-2 3 1v6-4q3-2 3 1v7q0 4-3 6Z',
    north:'M12 2 3 22l9-5 9 5Z'
  };
  function svg(id){
    const fill=['north','heart','food','moon'].includes(id)?'currentColor':'none';
    return `<svg fill="${fill}" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="${id==='pause'?4:1.9}" stroke-linejoin="round" stroke-linecap="round"><path d="${icons[id]}"/></svg>`
  }
  document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=svg(el.dataset.icon));
  const arts={}, kinds=Object.keys(recipes);
  for(const id of [...items,...kinds])arts[id]=icon(id);
  $('eatIcon').src=arts.berry;
  const info={
    fire:'驱散狼群。初始可燃烧 105 秒，每次添柴延长 55 秒。',trap:'伤害触碰的狼，能触发 4 次。互动可拆除并回收 1 木材。',
    beacon:'要建在营火附近。守过第一夜，在白天靠近信标发报。',spear:'永久装备。攻击距离从 88 提至 128，伤害从 19 提至 36。',
    meal:'在燃烧的营火旁烹饪并立即食用，恢复 55 饱食、28 生命。'
  };
  const key='pinewatch.save.v1';
  let b,view,started=false,last=performance.now(),clock=0,autoTime=0,autoEatCooldown=0;
  let muted=false,audio,mode=null,rate=1,target=null,place=null,cursor=null,toastTime=0,hudKey='', bagKey='', hover=null;
  let stepDistance=0, walking=false,interactionLock=null;
  function save(){
    if(!started)return true;
    try{localStorage.setItem(key,b.serialize());return true}catch{return false}
  }
  function load(){
    try{
      muted=localStorage.getItem('pinewatch.mute')==='1';
      const json=localStorage.getItem(key);if(!json)return null;
      started=true;return Forest.restore(json)
    }catch{started=false;return null}
  }
  b=load()||new Forest();
  view=new Painter(screen,$('map'),b);
  function sound(kind){
    if(muted||!window.AudioContext)return;
    try {
      audio ||= new AudioContext();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
      const [hz,hz2,len,amp,noise]=({
        swing:[280,36,.14,.055,.3],hit:[146,54,.15,.1,.38],damage:[98,31,.25,.16,.32],
        chop:[220,67,.115,.13,.27],loot:[545,780,.095,.044,.03],step:[110,38,.062,.018,.7],
        build:[170,54,.15,.14,.19],tap:[430,280,.058,.026,.1],win:[260,450,.38,.08,.13],lose:[136,32,.48,.15,.08]
      })[kind]||[190,75,.13,.06,.15];
      // Single transient with a pitched impact and a short noise tail.
      const rate=audio.sampleRate, clip=audio.createBuffer(1,Math.ceil(len*rate),rate), data=clip.getChannelData(0);
      let phase=0,brown=0;
      for(let i=0;i<data.length;i++){
        const f=i/data.length;
        phase+=(hz+(hz2-hz)*f)*Math.PI*2/rate;
        brown=brown*.8+(Math.random()-.5)*.65;
        data[i]=((1-noise)*Math.sin(phase)+brown*noise)*amp*Math.pow(1-f,2)*Math.min(1,i/45);
      }
      const src=audio.createBufferSource();src.buffer=clip;src.connect(audio.destination);src.start();
    }catch{}
  }
  function notice(text,duration=2.9){
    $('toast').textContent=text;$('toast').classList.add('show');toastTime=clock+duration;
  }
  function process(){
    for(const e of b.events){
      if(e.type==='tip'){notice(e.text);continue}
      view.effect(e);sound(e.type);
      if(e.type==='win'||e.type==='lose'){save();open('result');}
      if(['build','loot'].includes(e.type))save()
    }
    b.events.length=0
  }
  function cost(kind) {return Object.entries(recipes[kind]).map(([k,n])=>names[k]+' ×'+n).join('　')}
  function slot(k,n,need=false){
    const stock=b.inventory[k];
    return `<div class="item ${need&&stock>=n?'ok':''}" title="${names[k]}"><img src="${arts[k]}" alt="${names[k]}">${need?'':'<em>'+names[k]+'</em>'}<span>${stock}${need?'<small> / '+n+'</small>':''}</span></div>`;
  }
  $('belt').innerHTML=kinds.map((id,i)=>`<button id="tool-${id}" data-action="${id}" title="${names[id]} · ${cost(id)}&#10;${info[id]}"><img src="${arts[id]}" alt=""><span>${names[id]}</span><kbd>${i+1}</kbd></button>`).join('')+
    `<button data-action="craft" id="recipes" title="打开制作手册〔B〕"><img src="pine.svg" alt=""><span>配方</span><kbd>B</kbd></button>`;
  function setSound(){
    $('sound').innerHTML=svg(muted?'mute':'sound');$('sound').setAttribute('aria-pressed',String(!muted))
  }
  setSound();
  function hint(n){
    switch(n.kind){
      case 'tree':return '砍伐 · '+n.hp+' 次';
      case 'rock':return '采石 · '+n.hp+' 次';
      case 'bush':return '摘浆果';
      case 'trap':return '拆除木刺阵';
      case 'fire':return n.fuel>0?'添柴 · 余火 '+Math.ceil(n.fuel)+' 秒':'点火 · 木材 ×1';
      case 'beacon':return b.day===1||b.night?'检查信标':'发出信号';
      case 'crate':return '取出透镜';
    }
  }
  function waypoint(){
    const kind=b.goal[2];
    if(kind==='crate')return b.nodes.find(n=>n.kind==='crate');
    if(kind==='beacon'&&b.beacon)return b.beacon;
    return b.fire
  }
  function hud(){
    const p=b.player;
    for(const id of ['hp','food']){
      const x=Math.ceil(p[id]);
      if($(id+'Value').textContent!==String(x)){
        $(id+'Value').textContent=x;$(id).style.width=x+'%';
      }
    }
    const tkey=[b.day,b.night,Math.ceil(b.remaining),rate,b.phase,started].join();
    if(hudKey!==tkey){
      hudKey=tkey;
      $('sun').innerHTML=svg(b.night?'moon':'sun');
      $('sun').style.color=b.night?'#bcd4f5':'#ffcf73';
      $('day').textContent='第 '+b.day+' 天 · '+(b.night?'夜晚':b.remaining<20?'黄昏':'白昼');
      $('remaining').textContent=(b.night?'天亮':'入夜')+'倒计时 '+Math.ceil(b.remaining)+'s';
      $('speed').textContent=rate+'×'
    }
    const [title,desc,id]=b.goal;
    const dest=waypoint(),far=dest && dist(p,dest)>105;
    const newKey=[...Object.values(b.inventory),p.spear,title,place?.kind,b.safe,!!b.nearby,b.lit&&dist(b.fire,p)<=92,started,p.food<25,far,!!target].join();
    if(newKey!==bagKey){
      bagKey=newKey;
      const steps=['搭建营火','寻找透镜','搭建信标','守到天亮','发出求救信号'];
      $('step').textContent=title==='重新点火'?'!':(steps.indexOf(title)+1)+' / 5';
      $('goal').textContent=title;$('description').textContent=desc;
      $('navigate').hidden=!far;
      $('navigate').textContent=target?'停止移动':'前往'+names[dest?.kind]+'  →';
      $('needs').innerHTML=['搭建营火','搭建信标'].includes(title)?Object.entries(recipes[id]).map(([k,n])=>slot(k,n,true)).join(''):'';
      $('bag').innerHTML=items.map(k=>slot(k)).join('');
      for(const id of kinds){
        const el=$('tool-'+id);
        el.classList.toggle('ready',!b.missing(id));el.classList.toggle('current',place?.kind===id);
        if(id==='spear')el.querySelector('span').textContent=p.spear?'已装备':names[id];
      }
      $('placeActions').hidden=!place;
      $('hint').textContent=place?'点击地面放置 '+names[place.kind]+' · 右键取消':!started?'WASD 移动　按住 E 采集　或直接点选资源':
        p.food<25?'快饿坏了！吃浆果 F 或烹饪热果汤 5':b.safe?'火光庇护中 · 狼群无法靠近':'点击地面移动 · 点选资源采集 · H 生存手册';
      $('use').classList.toggle('active',!!b.nearby);
    }
    if(clock>=toastTime)$('toast').classList.remove('show')
  }
  function button(id,text,primary=false){
    return `<button data-action="${id}" class="${primary?'primary':''}">${text}</button>`
  }
  function cancel(){
    place=null;target=null;interactionLock=null;
  }
  function open(page){
    cancel();keys.clear();mode=page;
    const end=b.phase!=='play';
    let body='',title='';
    if(page==='help'){
      title='生存手册';
      body=`<div class="guide">
        <p><strong>01　砍树、采石、生火</strong><br>WASD 或方向键移动，靠近后按住 E 采集。也可以点选目标自动走近。选择营火，点击身边空地或按 E 放置。右键或 Esc 取消。</p>
        <p><strong>02　过桥取回透镜</strong><br>点击任务下的前往按钮，或沿土路跨过木桥向东北走。小地图上的黄点是巡林箱，白点是你。带回透镜，在营火虚线范围内建信标。</p>
        <p><strong>03　守夜与救援</strong><br>夜晚狼群会攻击，火光可驱狼。靠近营火按 E 添柴，空格挥击。F 进食，热果汤能恢复更多生命。次日白天在营火燃烧时与信标互动获救。</p>
        <p><strong>快捷键</strong>　1–5 选择配方，B 打开制作手册，T 切换 1、2、4 倍时间，M 音效，Esc 暂停。进度保存在本机浏览器。</p>
        </div><div class="actions">${button('back','返回营地',true)}</div>`
    }else if(page==='pause'){
      title='休息片刻';
      body=`<p>第 ${b.day} 天 · ${b.night?'夜晚':'白昼'}　已击退 ${b.kills} 匹灰狼</p>
        <p>${save()?'已在本机保存当前进度。':'浏览器未允许本地存档，请保持页面打开。'}</p>
        <div class="actions">${button('back','继续探索',true)}${button('help','生存手册')}${button('confirm','重新开始')}</div>`
    }else if(page==='confirm'){
      title='重新开始？';
      body='<p>此操作将替换当前营地和本机存档。</p><div class="actions">'+button('pause','取消',true)+button('restart','确认重开')+'</div>'
    }else if(page==='craft'){
      title='制作手册';
      body=kinds.map((id,i)=>`<div class="recipe">
        <img src="${arts[id]}" alt=""><div><b>${names[id]}</b><small>${cost(id)}</small><p>${info[id]}</p></div>
        <button data-action="${id}" class="${b.missing(id)?'disabled':'primary'}">${i<3?'建造':i===3?'制作':'烹饪'}</button></div>`).join('')+
        '<div class="actions">'+button('back','返回营地')+'</div>'
    }else if(page==='result'){
      const win=b.phase==='won';
      title=win?'信号已送达':'林中失联';
      body=`<img class="hero" src="${arts[win?'beacon':'fire']}" alt=""><p>${win?'林区救援队收到了你的信号，正沿着河流赶来。':b.player.food===0?'寒冷和饥饿耗尽了体力。试试提前摘些浆果。':'狼群闯进了营地。下一次，记得给营火添柴。'}</p>
        <p>坚持了 ${Math.floor(b.time)} 秒　建成 ${b.buildings.length} 处设施　击退 ${b.kills} 匹灰狼</p>
        <div class="actions">${button('restart','再次出发',true)}</div>`
    }
    panel.innerHTML=(end?'':'<button class="close" aria-label="关闭" data-action="back">×</button>')+'<div class="kicker">PINEWATCH</div><h2 id="dialogTitle">'+title+'</h2>'+body;
    if(!panel.open)panel.showModal();panel.scrollTop=0;
  }
  function close(){
    if(b.phase!=='play')return;
    mode=null;panel.close();last=performance.now();keys.clear();
  }
  function choose(kind){
    if(mode)close();
    if(place?.kind===kind){cancel();return}
    cancel();
    if(kind==='spear'||kind==='meal'){b.craft(kind);process();return}
    const problem=b.missing(kind);
    if(problem){notice(problem);return}
    const p=b.player;
    let x=p.x+70,y=p.y+40;
    for(let i=0;i<16;i++){
      const a=.9+i*Math.PI/8;
      x=p.x+Math.cos(a)*87; y=p.y+Math.sin(a)*87;
      if(!b.positionError(kind,x,y))break;
    }
    place={kind,x,y,hp:1,fuel:105,error:b.positionError(kind,x,y)};
    cursor=null;
  }
  function drop(){
    if(!place)return;
    if(b.build(place.kind,place.x,place.y))cancel();
    process();
  }
  function action(id){
    sound('tap');
    if(id==='restart'){
      b=new Forest();started=false;rate=1;cancel();close();view.follow(b.player);notice('新一天开始了');
      try{localStorage.removeItem(key)}catch{}
      return
    }
    if(b.phase!=='play')return;
    if(id==='back'){close();return;}
    if(['craft','pause','confirm','help'].includes(id)){open(id);return}
    if(id==='sound'){
      muted=!muted;setSound();try{localStorage.setItem('pinewatch.mute',String(Number(muted)))}catch{}
      return
    }
    if(id==='cancel'){cancel();return;}
    started=true;
    if(id==='navigate'){
      if(target){cancel();return}
      const n=waypoint();
      if(n){cancel();target={x:n.x,y:n.y};if(n.kind==='crate')target.subject=n;}
      return
    }
    if(id==='speed'){rate=rate===1?2:rate===2?4:1;notice('时间流速 ×'+rate,1.5)}
    if(kinds.includes(id))choose(id);
    if(id==='eat')b.eat();
    if(id==='drop')drop();
    if(id==='use'){
      if(place)drop();
      else if(b.nearby){target={x:b.nearby.x,y:b.nearby.y,subject:b.nearby};}
      else notice('走近树木或岩石，也可以直接点选资源。');
    }
    if(id==='attack'){cancel();b.attack()}
    process()
  }
  document.addEventListener('click',e=>{
    const item=e.target.closest('[data-action]');
    if(item)action(item.dataset.action)
  });
  panel.addEventListener('cancel',e=>{e.preventDefault();close()});
  const direction=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
  addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
    const id=e.code;
    if(mode){
      if(id==='KeyB'&&mode==='craft'||id==='KeyH'&&mode==='help')close();
      return
    }
    if(id==='Escape'){e.preventDefault();if(place||target)cancel();else open('pause');return}
    const command={KeyF:'eat',KeyB:'craft',KeyH:'help',KeyM:'sound',KeyT:'speed'}[id];
    if(command){action(command);return}
    if(/^Digit[1-5]$/.test(id)){action(kinds[Number(id[5])-1]);return}
    if(!direction.includes(id)&&id!=='Space'&&id!=='KeyE')return;
    e.preventDefault();started=true;
    if(id==='KeyE'&&place){drop();return}
    keys.add(id);
    target=null;
    if(id==='KeyE'){
      interactionLock=hover&&hover.hp>0&&dist(hover,b.player)<=PineWorld.REACH?hover:b.nearby;
      if(interactionLock)b.interact(interactionLock);
      else notice('附近没有可互动的目标',1.6);
    }
    if(id==='Space'){cancel();b.attack()}
  });
  addEventListener('keyup',e=>{
    keys.delete(e.code);
    if(e.code==='KeyE')interactionLock=null;
  });
  addEventListener('blur',()=>{keys.clear();save();if(started&&!mode)open('pause')});
  addEventListener('pagehide',save);
  addEventListener('resize',()=>{view.resize();view.follow(b.player)});
  function findNode(point){
    let candidate=null,distance=1e6;
    for(const n of [...b.nodes,...b.buildings]){
      if(n.hp<=0)continue;
      const h=({tree:150,rock:47,bush:36,fire:53,trap:42,beacon:129,crate:58}[n.kind]||20)*(n.size||1);
      const w=n.kind==='tree'?49:36;
      if(Math.abs(n.x-point.x)>w||n.y-point.y>h||point.y>n.y+19)continue;
      const d=Math.hypot(n.x-point.x,(n.y-h*.33-point.y)*.75);
      if(d<distance){candidate=n;distance=d}
    }
    return candidate;
  }
  screen.addEventListener('contextmenu',e=>e.preventDefault());
  screen.addEventListener('pointermove',e=>{
    if(mode||e.pointerType==='touch')return;
    cursor={x:e.clientX,y:e.clientY};
    hover=findNode(view.world(cursor.x,cursor.y));
    screen.style.cursor=hover&&!place?'pointer':'crosshair';
  });
  screen.addEventListener('pointerleave',()=>{hover=null;cursor=null});
  screen.addEventListener('pointerdown',e=>{
    if(mode)return;
    if(e.button!==0){cancel();return}
    started=true;
    const point=view.world(e.clientX,e.clientY);
    if(place){
      Object.assign(place,point);drop();return
    }
    const node=findNode(point);
    if(node){target={x:node.x,y:node.y,subject:node};return}
    if(!walkable(point.x,point.y)){notice('沿路从木桥过河',1.6);return}
    target=point
  });
  $('map').addEventListener('pointerdown',e=>{
    if(mode)return;
    const r=$('map').getBoundingClientRect();
    const point={x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height};
    const dest=waypoint();
    if(dest && dist(dest,point)<72){point.x=dest.x;point.y=dest.y;if(dest.kind==='crate')point.subject=dest;}
    if(!walkable(point.x,point.y)){notice('请选择地图上的陆地');return;}
    started=true;cancel();target=point;
  });
  function walkTo(n){
    const p=b.player;
    if(n.subject && n.subject.hp<=0){target=null;return [0,0]}
    if(n.subject&&dist(n,p)<79){
      if(b.cool===0){
        b.interact(n.subject);
        if(n.subject.hp<=0||!['tree','rock'].includes(n.subject.kind))target=null;
      }
      return [0,0]
    }
    if(dist(n,p)<4){target=null;return [0,0]}
    if(!n.path)n.path=route(p,n);
    if(!n.path){target=null;notice('请在附近选择一块平地');return [0,0]}
    if(n.path.length && dist(p,n.path[0])<3.5)n.path.shift();
    const next=n.path[0]||n;
    return [next.x-p.x,next.y-p.y];
  }
  const pressed=(a,b)=>Number(keys.has(a)||keys.has(b));
  function update(dt){
    if(!started||mode||b.phase!=='play')return;
    let dx=pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft');
    let dy=pressed('KeyS','ArrowDown')-pressed('KeyW','ArrowUp');
    if(dx||dy)target=null;
    if(target)[dx,dy]=walkTo(target);
    walking=!!(dx||dy);
    if(walking){
      stepDistance+=dt;if(stepDistance>.29){stepDistance=0;sound('step')}
    }
    if(keys.has('KeyE')&&['tree','rock'].includes(interactionLock?.kind))b.interact(interactionLock);
    if(keys.has('Space'))b.attack();
    b.tick(dt,dx,dy);
    autoTime+=dt;
    if(autoTime>7){autoTime=0;save()}
    if(b.player.food<24&&clock>autoEatCooldown){notice('饥饿！按 F 吃浆果，或靠近营火烹饪。');autoEatCooldown=clock+18}
    process()
  }
  function frame(now){
    const dt=Math.min(.06,(now-last)/1000);last=now;
    if(!mode){
      clock+=dt;
      let remaining=dt*rate;
      while(remaining>0){const step=Math.min(.018,remaining);update(step);remaining-=step}
      if(place){
        if(cursor)Object.assign(place,view.world(cursor.x,cursor.y));
        place.error=b.positionError(place.kind,place.x,place.y);
      }
      if(hover?.hp<=0)hover=null;
      if(cursor)hover=findNode(view.world(cursor.x,cursor.y));
      const marker=waypoint();
      view.paint(b,clock,dt,{moving:walking,focus:target?.subject||hover||b.nearby,place,target,marker,hint});
      hud()
    }
    requestAnimationFrame(frame)
  }
  view.paint(b,0,0,{moving:false,focus:b.nearby,hint});hud();
  if(b.phase!=='play')open('result');else if(started)open('pause');
  requestAnimationFrame(frame);
})();
