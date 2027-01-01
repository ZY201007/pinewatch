/* Hand-drawn canvas primitives, cached world terrain and animated inhabitants. */
(function() {
  'use strict';
  const {W,H,DAY,PERIOD,names,dist,clamp,river,bank,bridges,trail,rng}=PineWorld;
  const TAU=Math.PI*2, sin=Math.sin, cos=Math.cos;
  let g;
  function canvas(w,h){const c=document.createElement('canvas'); c.width=w;c.height=h;return c;}
  function begin(fill,edge,width=1){
    if(fill){g.fillStyle=fill;g.fill()}
    if(edge){g.strokeStyle=edge;g.lineCap='round';g.lineJoin='round';g.lineWidth=width;g.stroke()}
  }
  function poly(points,fill,edge,width){
    g.beginPath();g.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
    if(fill)g.closePath();begin(fill,edge,width);
  }
  function ellipse(x,y,rx,ry,c,angle=0,edge=null,width=1){
    if(rx<=0||ry<=0)return;
    g.beginPath();g.ellipse(x,y,rx,ry,angle,0,TAU);begin(c,edge,width)
  }
  function rect(x,y,w,h,c,r=0,edge=null,line=1){
    g.beginPath();g.roundRect(x,y,w,h,r);begin(c,edge,line);
  }
  function line(x,y,a,b,color,width=1){poly([x,y,a,b],null,color,width)}
  function gradient(x,y,r,c1,c2){
    const grad=g.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,c1);grad.addColorStop(1,c2);
    return grad;
  }
  function glow(x,y,r,c){ellipse(x,y,r,r,gradient(x,y,r,c,c.slice(0,7)+'00'))}
  function local(x,y,scale=1,flip=1){g.save();g.translate(x,y);g.scale(scale*flip,scale)}
  function shade(x,y,w,h,opacity=.2){
    ellipse(x+4,y+4,w+6,h+4,'rgba(19,45,38,'+opacity*.5+')');
    ellipse(x,y+1,w,h,'rgba(10,37,35,'+opacity+')')
  }
  function grass(x,y,s,k){
    poly([x-6*s,y-6*s,x-1*s,y-2*s,x+s,y-9*s,x+2*s,y-2*s,x+7*s,y-5*s,x+3*s,y+1*s,x-3*s,y+1*s],k)
  }
  function scrub(x,y,s,rand,berries=false){
    local(x,y,s);
    shade(0,1,26,10);
    for(let i=0;i<8;i++) {
      const xx=(i-3.5)*5.2, yy=-2-(4-Math.abs(i-3.5))*2.6;
      ellipse(xx,yy,8.5,9.5,'#284c38');
    }
    for(let i=0;i<22;i++) {
      const xx=rand()*44-22, yy=-5-(1-Math.abs(xx)/28)*rand()*20;
      ellipse(xx,yy,6+rand()*4,4+rand()*3,yy<-12?'#718c41':'#456b38',rand()*2-1);
      ellipse(xx-2,yy-2,4,2.5,yy<-12?'#bbbd57':'#87a236',-.5);
    }
    if(berries){
      for(const [xx,yy] of [[-19,-15],[2,-22],[15,-13],[-8,-9],[9,-4]]){
        for(const [a,b] of [[-2,0],[4,1],[0,5]]){
          ellipse(xx+a,yy+b,4.2,4.5,'#be3432',0,'#73283c',1);
          ellipse(xx+a-1,yy+b-2,2.6,2.6,'#fc6444');
          ellipse(xx+a-2,yy+b-3,1,1,'#ffdc81');
        }
      }
    }
    g.restore()
  }
  function rock(x,y,s,variant){
    local(x,y,s,variant%2>1?1:-1);
    shade(2,1,32,13);
    const blue=variant%3<2;
    const light=blue?'#b6c5bc':'#e0cba2', base=blue?'#849ea2':'#ae9982', side=blue?'#526c78':'#766c65';
    poly([-33,-5,-28,-22,-11,-36,9,-37,23,-28,31,-5,19,5,-8,9,-27,4],side,'#384c4b',2.5);
    poly([-32,-5,-27,-23,-8,-35,6,-35,13,-12,-7,1,-23,3],base);
    poly([-28,-22,-10,-36,10,-36,22,-27,5,-25,-9,-15],light);
    poly([-8,-15,5,-24,22,-27,14,-9,5,-3],blue?'#709198':'#90806a');
    poly([14,-9,31,-5,19,5,-5,8,6,0],blue?'#455e6e':'#635d58');
    line(-24,-21,-10,-33,'#e7e5cb',2);
    poly([-7,-16,-3,-11,-7,-1],null,side,2);
    ellipse(-14,-29,7,3,'#899a50',-.45);
    for(let i=0;i<3;i++) {
      const a=21+i*7,b=9-i*4;
      poly([a-7,b,a-4,b-7,a+2,b-8,a+6,b,a,b+2],base,'#44565a',1.4)
    }
    g.restore();
  }
  function tree(x,y,s,seed,alive=true){
    const rand=rng((seed*781+11)|0);
    local(x,y,s);
    // A warm rim on the left edge, four ragged whorls of needles.
    const palettes=[
      ['#173f38','#205543','#326c45','#52884b','#87aa4f'],
      ['#143c3a','#19504b','#27685a','#388570','#69ad7b'],
      ['#294439','#3b6540','#578143','#7f9e42','#b3bb4d'],
      ['#163937','#19514b','#226259','#358470','#6fad73'],
      ['#243f33','#305b3e','#407543','#61984e','#93be5a'],
      ['#5d4727','#865b2b','#b57b26','#df9f32','#f0c556']
    ];
    const [deep,dark,mid,lit,rim]=palettes[Math.floor(rand()*palettes.length)];
    const high=alive?103:13;
    poly([-18,3,-10,-6,-7,-high,7,-high,10,-5,16,3,4,1,0,6,-6,1],'#73492e','#42382c',2.5);
    poly([-13,-1,-9,-8,-6,-high,0,-high,-4,-9], '#aa7139');
    line(4,-8,3,-high,'#51382a',2);
    if(!alive){
      ellipse(0,-13,11,5,'#d79049',0,'#603921',1.5);ellipse(0,-13,6,3,'#f2c47b',0,'#aa733e',1.25);
      g.restore();return;
    }
    const width=47+rand()*13;
    for(let i=0;i<4;i++){
      const w=width*(1-i*.158),h=60-i*2.3,base=-25-i*24;
      const tip=base-h, ox=(rand()-.5)*4;
      const points=[ox,tip,-w*.37,tip+h*.46,-w*.34,tip+h*.35,-w*.64,tip+h*.66,-w*.59,tip+h*.52,-w,base-3,-w*.79,base,-w*.66,base-3,-w*.68,base+4,-w*.43,base+1,-w*.47,base+6,-w*.2,base+5,-w*.15,base+3,0,base+11,w*.19,base+6,w*.37,base+3,w*.43,base+6,w*.65,base+1,w*.6,base-3,w*.87,base,w,base-4,w*.65,tip+h*.57,w*.7,tip+h*.68,w*.35,tip+h*.37,w*.4,tip+h*.5];
      poly(points,deep,deep,2);
      poly([ox,tip,-w*.37,tip+h*.46,-w*.34,tip+h*.35,-w*.64,tip+h*.66,-w*.59,tip+h*.52,-w,base-3,-w*.57,base-5,-w*.35,base-8,-w*.21,base,-w*.04,base+2,w*.02,base-6,w*.16,base,w*.38,base-9,w*.6,base-8,w*.84,base-4,w*.4,base-27],mid);
      poly([ox,tip,w*.4,base-28,w*.35,base-34,w*.66,base-21,w*.54,base-25,w*.93,base-4,w*.5,base-9,w*.46,base-5,w*.18,base-15,w*.08,base-3],dark);
      poly([ox,tip,-w*.345,tip+h*.46,-w*.34,tip+h*.35,-w*.64,tip+h*.66,-w*.59,tip+h*.52,-w*.95,base-4,-w*.66,base-10,-w*.7,base-6,-w*.42,base-14,-w*.45,base-9,-w*.24,base-13,-w*.12,base-25],lit);
      for(let j=0;j<9;j++){
        const factor=rand(),xx=-(.12+.62*factor)*w,yy=base-5-rand()*10-14*(1-factor);
        poly([xx-3,yy,xx+5,yy-12,xx+3,yy-4,xx+7,yy-6],j%3===0?rim:lit);
      }
    }
    grass(10,4,.95,'#799345');g.restore();
  }
  function boards(x,y,w,h,rand){
    local(x,y);
    const n=Math.floor(w/19),size=w/n;
    rect(-w/2-5,-h/2, w+10,h+9,'#322f2c',6);
    for(let i=0;i<n;i++) {
      const a=i*size-w/2, v=rand()*5-2;
      rect(a,-h/2+v,size-.8,h,'#9d6336',2,'#623f2b',1.5);
      rect(a+1,-h/2+v+1,size-3,h-4,['#cb8a4b','#e0a15d','#bd7b49'][i%3],1);
      line(a+5,14,a+5,-26+rand()*22,'#f1bc746b',2);
      line(a+size*.7,35,a+size*.7,rand()*10,'#80523580',1.5);
      for(const j of [-1,1])ellipse(a+size/2,j*(h/2-9),1.8,2.3,'#5d4836');
    }
    for(const p of [-1,1]){
      const y=p*h/2;
      for(let i=-2;i<=2;i++){
        const x=i*w/4;
        if(i<2){
          g.beginPath();g.moveTo(x,y-19);g.quadraticCurveTo(x+w/8,y+2,x+w/4,y-19);begin(null,'#402f24',6);begin(null,'#ce9a5d',3);
        }
        rect(x-6,y-25,12,25,'#815331',3,'#4c3728',2);
        ellipse(x,y-25,6,4,'#deab6b',0,'#503c2c',2);
        line(x-5,y-17,x+5,y-17,'#e6c78e',3);
      }
    }
    g.restore();
  }
  function makeTerrain(seed){
    const previous=g,c=canvas(W+400,H+400);
    g=c.getContext('2d',{alpha:false});g.translate(200,200);
    const rand=rng(seed);
    rect(-200,-200,W+400,H+400,'#719852');
    for(let i=0;i<580;i++) {
      const x=rand()*W,y=rand()*H,r=60+rand()*200;
      const colors=['#f2da6958','#5180416a','#3466468d','#9fc36a69','#5c934375'];
      glow(x,y,r,colors[Math.floor(rand()*colors.length)]);
    }
    // Trail, several translucent margins and tiny flecks.
    for (const [w,c] of [[100,'#d9b76924'],[74,'#d9b76947'],[49,'#d9b76990'],[27,'#d7b77270']]) {
      const path=[];
      for(let x=250;x<W-134;x+=11)path.push(x,trail(x)+rand()*8);
      poly(path,null,c,w);
    }
    for(let i=0;i<17700;i++) {
      const x=rand()*W,y=rand()*H,sz=rand()*5+1;
      if(Math.abs(y-trail(x))<30){
        ellipse(x,y,sz,sz*.45,i%2?'#7a733958':'#ffe09c7a');
        continue;
      }
      if(i%4===0)grass(x,y,rand()*.8+.3,i%3?'#4a713c50':'#c8e8798a');
      else ellipse(x,y,sz,sz*.47,i%3?'#c9e18151':'#41663733',rand()-.5);
    }
    for(let i=0;i<455;i++){
      const x=rand()*W,y=rand()*H;
      if(Math.abs(y-trail(x))<37)continue;
      const c=rand()<.4?'#fff8cc':rand()<.72?'#ffe65f':'#d7bcf5';
      for(let j=0;j<6;j++){
        const xx=x+rand()*31, yy=y+rand()*18;
        line(xx,yy,xx-1,yy-5,'#4e7843',1.2);
        ellipse(xx-1,yy-6,2.4,1.9,c);ellipse(xx,yy-6,.9,.7,'#e6a74a');
      }
    }
    for (const [extra,color] of [[29,'#a8be5d'],[19,'#c5b05d'],[9,'#e1c478'],[3,'#997f47'],[0,'#85cebe'],[-7,'#47b4aa'],[-16,'#2b9aa2'],[-28,'#258291']]){
      const pts=[];
      for(let j=-1;j<=1;j+=2)for(let i=-200;i<=H+200;i+=5){
        const y=j===1?i:H-i;
        pts.push(river(y)+j*(bank(y)+extra),y);
      }
      poly(pts,color);
    }
    for(let i=0;i<1200;i++){
      const y=rand()*H,x=river(y)+rand()*120-60;
      line(x,y,x+rand()*15+3,y+rand()*2,'#defbf82c',rand()*1.7+.5);
    }
    for(let i=0;i<210;i++){
      const y=rand()*H,x=river(y)+(rand()<.5?-1:1)*(bank(y)+rand()*34-15);
      if(bridges.some(h=>Math.abs(y-h)<55))continue;
      if(rand()<.4){
        const s=3+rand()*7;
        ellipse(x,y+2,s+2,s*.7,'#3b5a52');ellipse(x,y,s,s*.65,'#7b9080');ellipse(x-1,y-2,s*.66,s*.38,'#bac3a5');
      }else grass(x,y,1+rand(),'#437343');
    }
    for(const y of bridges)boards(river(y),y,338,79,rand);
    // Painterly tree line around the playable area.
    for(let y=-120;y<H+230;y+=49)for(let x=-190;x<W+230;x+=60){
      if(x>5&&x<W-16&&y>0&&y<H+80)continue;
      if(Math.abs(x-river(y))<100)continue;
      const xx=x+rand()*36,yy=y+rand()*35;
      tree(xx,yy,1.1+rand()*.6,rand()*200);
    }
    g.restore();g=previous;
    return c;
  }
  function chest(x,y,opened,t){
    local(x,y);shade(0,0,34,13);
    rect(-30,-31,60,33,'#925539',3,'#3f3027',3);
    for(const yy of [-20,-11])line(-28,yy,28,yy,'#5b3927',2);
    rect(-31,-42,62,14,opened?'#493627':'#d68d40',5,'#442d20',2);
    for(const xx of [-23,17])rect(xx,-41,7,40,'#686354',1,'#393734',1.5);
    if(!opened){
      rect(-6,-33,12,15,'#fbd167',2,'#875731',2);ellipse(0,-27,2,3,'#5e4221');
      const v=sin(t*3)*4;
      glow(0,-72+v,46,'#ffe096a0');
      poly([0,-90+v,14,-75+v,0,-60+v,-14,-75+v],'#f8d77b','#fff4ce',2);
      line(0,-81+v,0,-74+v,'#643b28',3);ellipse(0,-68+v,2,2,'#643b28');
    }g.restore();
  }
  function flame(x,y,s,t,signal=false) {
    local(x,y,s);
    const c=signal?'#72ffe9':'#ff7025';
    glow(0,-18,70,signal?'#76fff8b0':'#ffac449f');
    for(let i=0;i<6;i++){
      const u=t*7+i*1.3,xx=sin(i*3.6)*10;
      g.beginPath();g.moveTo(xx-7,0);
      g.bezierCurveTo(xx-15,-25,xx+10,-29,xx+sin(u)*8,-38-13*cos(u));
      g.bezierCurveTo(xx+6,-27,xx+20,-7,xx+7,0);g.closePath();
      begin(i<3?c:signal?'#bcfffe':'#ffbd35');
    }
    ellipse(0,-10,8,17,'#fff7ac',.22);
    for(let i=0;i<10;i++){
      const d=(i*13+t*40)%85;
      ellipse(sin(i+3*d/27)*14+d*.15,-d-15,1.9,2.9,'#fff294');
    }g.restore();
  }
  function structure(n,t,lit){
    local(n.x,n.y);
    shade(0,1,36,15);
    if(n.kind==='fire'){
      for(let i=0;i<10;i++){
        const x=cos(i*.63)*28,y=sin(i*.63)*14;
        ellipse(x,y,9,7,'#687573',.2,'#374344',2);ellipse(x-2,y-2,6,3,'#a5ac98');
      }
      for(let d=-1;d<=1;d+=2){
        line(-18*d,3,18*d,-13,'#3e2e24',13);line(-18*d,3,18*d,-13,'#9e542c',8);
        ellipse(-18*d,3,5,4,'#e2a14c');
      }
      if(n.fuel>0)flame(0,-7,.82+Math.min(n.fuel/250,.4),t);
    }else if(n.kind==='trap'){
      for(let i=0;i<7;i++){
        const x=(i%4-1.5)*16+(i<4?0:8),y=i<4?-13:6;
        poly([x-7,y,x-5,y-26,x,y-39,x+6,y-24,x+7,y+2],'#8b512b','#4d3424',2);
        poly([x-5,y-26,x,y-39,x+6,y-24],'#ffdfa0');line(x-3,y-23,x-3,y-4,'#bf8347',2);
      }
      line(-29,-8,29,-8,'#5d3b25',7);line(-29,-9,29,-9,'#dcc186',3);
    }else{
      for(const f of [-1,1]) {
        line(26*f,0,9*f,-89,'#482f22',11);line(26*f,0,9*f,-89,'#b87739',6);
        line(21*f,-13,-15*f,-55,'#613b22',7);line(21*f,-13,-15*f,-55,'#dea460',3);
      }
      rect(-25,-73,50,11,'#bd8042',2,'#553622',2);
      rect(-15,-108,30,36,'#2b686e',4,'#26373f',3);
      rect(-10,-102,20,25,'#b6f3d7',4,'#f4d281',3);
      for(let i=0;i<3;i++)line(-12,-98+i*8,12,-98+i*8,'#3d7e7c',2);
      poly([-26,-107,0,-129,26,-107],'#cf532d','#683d28',3);
      line(-22,-109,-1,-127,'#ffb14b',3);
      if(lit)glow(0,-91,47+sin(t*5)*4,'#92fff8cc');
      line(13,-68,28,-70,'#553622',4);
      poly([28,-72,48,-69+sin(t*5)*3,38,-62,50,-55,28,-57],'#e25428','#8e3822',1.7);
    }
    g.restore()
  }
  function hare(a,t){
    local(a.x,a.y,.92,a.face);
    const hop=a.moving?Math.max(sin(t*14),0)*6:0;
    shade(0,1,14,6,.13);g.translate(0,-hop);
    ellipse(-12,-7,5,5,'#fff2ce');ellipse(-3,-7,11,7,'#b99b76',0,'#705c45',1.5);
    ellipse(-4,-9,9,6,'#e2c795');
    for (const i of [0,5]){
      ellipse(5+i,-23,3.2,9,'#dec495',-.34+sin(t+a.x)*.13,'#775849',1);
      ellipse(5+i,-23,1.4,7,'#db956f',-.3);
    }
    ellipse(8,-14,7,6.8,'#f6dbac',0,'#765b48',1);
    ellipse(11,-15,1.5,1.8,'#3c3231');ellipse(15,-12,1.6,1.1,'#8c5041');
    g.restore()
  }
  function wolf(n,t){
    local(n.x,n.y,1.18,n.face);shade(0,0,24,8,.35);
    const gait=sin(t*14+n.seed);
    for(let i=0;i<4;i++){
      const x=i<2?-12:13;line(x,-13,x+(i%2?1:-1)*gait*7,-1,'#1b2337',5);
    }
    g.translate(0,-Math.abs(gait)*3);
    poly([-17,-16,-29,-25,-41,-23,-31,-15,-13,-10],'#435477','#1a2435',2);
    poly([-22,-10,-19,-23,-12,-25,3,-24,15,-32,24,-25,20,-12,9,-8,-6,-12,-15,-7],'#344668','#172337',2);
    poly([-19,-22,-11,-25,4,-24,14,-31,13,-23,-11,-19],'#65738d');
    poly([8,-21,11,-41,19,-31,27,-39,29,-26,38,-21,32,-14,21,-13,17,-7],'#394866','#172439',2);
    poly([13,-31,14,-37,18,-30],'#ce866d');
    poly([20,-17,31,-21,37,-19,30,-14,20,-12,16,-7],'#99a6ad');
    line(22,-26,28,-24,'#ff473c',3);ellipse(26,-25,1.3,1.8,'#ffec80');
    rect(-20,-53,44,5,'#392f36',2);rect(-19,-52,42*n.hp/68,3,'#fd6d54',2);
    g.restore()
  }
  function ranger(p,b,t,moving) {
    local(p.x,p.y,1.13,p.face);
    shade(0,1,21,8,.31);
    const walk=moving?sin(t*15):0,bob=moving?Math.abs(walk)*3:sin(3*t)*1.1;
    if(b.hit>.12 && Math.floor(t*12)%2===0)g.globalAlpha=.55;
    for(const i of [-1,1]) {
      local(i*(7+walk*3),-Math.max(i*walk*5,0));
      rect(-5,-19,10,15,'#29455a',3,'#292d32',1.5);
      rect(-5,-8,13,9,'#6c3a28',3,'#362b27',2);line(-3,-6,5,-6,'#b36a37',2);g.restore()
    }
    g.translate(0,-bob);
    const edge='#482d23';
    rect(-23,-41,18,28,'#8d4c28',6,edge,2.5);
    rect(-24,-38,19,11,'#b86e37',3,edge,1.5);
    line(-17,-39,-17,-25,'#e4ae5e',4);ellipse(-17,-30,2,2,'#79532b');
    rect(-26,-45,23,9,'#45726d',5,edge,2);
    line(-19,-44,-19,-37,'#f5bc69',2);
    poly([-15,-10,-12,-34,1,-44,13,-33,15,-12,4,-9,-3,-15],'#d56228',edge,2.5);
    poly([-8,-14,-4,-32,9,-34,12,-13,1,-12],'#f69b37');
    line(-10,-14,11,-14,'#5b3e2f',4);rect(1,-17,7,5,'#edc26d',1);
    poly([-9,-36,-26,-32,-38,-36+walk*6,-33,-29,-38,-26+walk*4,-22,-25,-6,-29],'#b33822',edge,1.5);
    rect(-14,-40,29,11,'#bc3c23',5,edge,2);
    line(-7,-33,8,-35,'#fa6633',2);
    // Oversized rain hood, brim, face, hair and a small brass clasp.
    ellipse(0,-50,21,19,'#c45b25',0,edge,2.7);
    ellipse(-2,-53,19,15,'#f6922d');
    poly([-20,-52,-15,-65,-4,-70,9,-67,3,-65,-7,-64,-15,-57],'#ffd173');
    ellipse(6,-47,15,13,'#623c29',0,edge,2);
    ellipse(8,-45,13,10,'#e8985b');
    ellipse(10,-46,11,8,'#ffca81');
    poly([-6,-51,0,-57,18,-53,10,-50,6,-49,7,-52,-2,-46],'#6d3c24');
    ellipse(6,-45,1.9,3,'#2c2721');ellipse(17,-45,1.7,2.7,'#2c2721');
    ellipse(3,-41,3,1.6,'#da7c47');line(10,-39,13,-39,'#854b31',1);
    poly([-13,-55,4,-61,19,-58,24,-54,7,-54,-8,-51],'#ffb331',edge,1.7);
    line(-7,-56,6,-59,'#ffde83',2);
    const swing=b.swing>.001?sin(b.swing/.3*Math.PI):0;
    local(13,-24);
    g.rotate(.27+swing*1.17+walk*.12);
    const length=p.spear?63:29;
    line(2,14,2,-length,edge,6);line(2,14,2,-length,'#d9a752',3);
    if(p.spear){
      poly([-5,-57,2,-80,9,-57,2,-54],'#e1d8c1','#473e37',2);
      line(-2,-55,6,-55,'#d4572d',5)
    }else{
      poly([-4,-31,8,-34,18,-39,21,-29,18,-18,7,-23,-4,-24],'#658087','#303c40',2);
      poly([15,-36,18,-38,20,-29,18,-19,13,-21,16,-28],'#dbe8da');
      line(0,-31,4,-32,'#efb54b',2);
    }
    g.restore();
    ellipse(12,-23,6.5,8,'#ef8e24',-.7,edge,2);ellipse(16,-20,5,5,'#76412b',0,edge,1.6);
    if(swing>.1){
      g.strokeStyle='#ffedbaba';g.lineWidth=4;g.beginPath();g.arc(0,-22,length+16,-1.6,-1.35+swing*1.83);g.stroke();
    }
    g.restore();
  }
  function dashed(x,y,r,color,fill,ratio=.73){
    g.save();g.setLineDash([7,5]);ellipse(x,y,r,r*ratio,fill,0,color,2);g.restore()
  }
  function label(x,y,text,accent='#fff5dd',size=15,bg='#182e2be8'){
    g.save();g.textAlign='center';g.textBaseline='middle';
    g.font=`bold ${size}px "Microsoft YaHei",sans-serif`;
    const w=g.measureText(text).width+24;
    rect(x-w/2,y-15,w,30,bg,9,'#f9d7a14d',1.2);
    g.fillStyle=accent;g.fillText(text,x,y+1);g.restore()
  }
  function icon(kind,size=96){
    const old=g,c=canvas(size,size);g=c.getContext('2d');
    local(size/2,size*.52,size/85);
    if(kind==='wood'){
      g.rotate(-.53);
      for(const [x,y] of [[-6,-7],[1,9],[3,-10]]){
        local(x,y);
        rect(-26,-8,51,17,'#b86c36',3,'#5d351c',2);
        line(-21,-4,19,-4,'#f9b661',2.6);
        line(-18,4,14,4,'#784022',2.5);
        ellipse(26,0,6.5,9,'#f4bf6d',0,'#5a311d',2);ellipse(26,0,3,5,'#c88740');
        g.restore()
      }
    }else if(kind==='stone')rock(0,15,1.1,5);
    else if(kind==='berry'){
      for(let i=0;i<3;i++){
        const x=(i-1)*18,y=i===1?12:-3;
        ellipse(x,y,14,16,'#da4036',0,'#722720',3);
        ellipse(x-5,y-5,5,5,'#ffa46a');
        line(x,y-13,0,-27,'#57421f',3)
      }
      ellipse(10,-24,19,8,'#8eb650',-.4,'#365027',2);
      ellipse(-9,-26,15,7,'#bed35b',.6,'#365027',2);
    }else if(kind==='lens'){
      ellipse(0,0,27,27,'#33828e',0,'#84552b',8);
      ellipse(0,0,27,27,null,0,'#fcd180',4);
      ellipse(-5,-6,18,13,'#62c6c2',-.6);ellipse(-9,-11,12,5.5,'#e2ffe8',-.7)
    }else if(kind==='spear'){
      g.rotate(.72);
      line(0,-23,0,39,'#895123',10);line(-2,-23,-2,38,'#f8b861',4);
      poly([0,-43,-12,-15,0,-8,12,-15],'#dde9d7','#596d70',2.5);
      poly([0,-43,12,-15,0,-8],'#80a1a8');line(-7,-7,7,-7,'#fa773a',6)
    }else if(kind==='meal'){
      g.beginPath();g.arc(0,-4,30,0,Math.PI);begin('#a0663f','#4c382f',4);
      ellipse(0,-5,32,9,'#e76531',0,'#f5c380',4);
      for(const x of [-11,0,11])poly([x,-10,x+3,-19,x-1,-26,x+2,-32],null,'#ffefd0',3);
    }else if(kind==='pine')tree(0,34,.48,62.53);
    else{
      const sc=kind==='beacon'?.56:kind==='fire'?.85:1.06;
      local(0,kind==='beacon'?37:kind==='fire'?19:13,sc);structure({kind,x:0,y:0,fuel:200},.4,true);g.restore()
    }
    g.restore();g=old;return c.toDataURL();
  }
  const heights={tree:158,rock:44,bush:34,crate:50,fire:60,trap:38,beacon:135};
  class Painter {
    constructor(surface,map,model){
      this.surface=surface;this.map=map;
      this.terrain=makeTerrain(model.seed);this.sprites=new Map();this.particles=[];
      this.bunnies=[[1040,862],[536,660],[1670,745],[1680,460],[875,390],[865,1132],[1950,980],[178,880],[1020,1265]].map(([x,y],i)=>({x,y,face:i%2?-1:1,v:i*6, moving:false}));
      this.shake=0;
      this.resize();this.follow(model.player);
    }
    resize(){
      const c=this.surface;this.ratio=Math.min(2,window.devicePixelRatio||1);
      this.width=c.clientWidth;this.height=c.clientHeight;
      c.width=this.width*this.ratio;c.height=this.height*this.ratio;
      this.zoom=clamp(this.height/750,.8,1.55);
      if(this.width<=760)this.zoom=clamp(this.width/605,.68,.93);
      this.viewW=this.width/this.zoom;this.viewH=this.height/this.zoom;
    }
    follow(p){
      const vw=this.viewW,vh=this.viewH;
      this.left=clamp(p.x-vw/2,-54,Math.max(-54,W-vw+54));
      this.top=clamp(p.y-vh*.53,-45,Math.max(-45,H-vh+65));
    }
    world(x,y){return {x:this.left+x/this.zoom,y:this.top+y/this.zoom}}
    effect(e){
      const colors={hit:'#ff9a78',damage:'#ff6860',build:'#ffe19b',loot:'#ffedab',chop:'#ffc05a'};
      if(e.type==='damage')this.shake=8;
      if(!colors[e.type])return;
      if(e.type!=='chop')this.particles.push({...e,age:0,text:e.text,color:colors[e.type]});
      for(let i=0;i<10;i++){
        const a=Math.random()*TAU,m=Math.random()*120;
        this.particles.push({...e,age:0,text:'',color:colors[e.type],vx:cos(a)*m,vy:-90+sin(a)*m});
      }
    }
    sprite(n){
      const key=n.kind+Math.floor(n.variant*7)%32+(n.hp>0?'alive':'dead');
      if(this.sprites.has(key))return this.sprites.get(key);
      const prev=g;
      const c=canvas(148,202);
      g=c.getContext('2d');g.translate(74,172);
      if(n.kind==='tree')tree(0,0,1,n.variant,n.hp>0);
      if(n.kind==='rock'&&n.hp>0)rock(0,0,1,n.variant);
      if(n.kind==='bush')scrub(0,0,1,rng(n.variant*999|0),n.hp>0);
      g=prev;this.sprites.set(key,c);return c;
    }
    mapView(b){
      const c=this.map;g=c.getContext('2d');g.save();g.scale(c.width/W,c.height/H);
      g.drawImage(this.terrain,200,200,W,H,0,0,W,H);
      for(const n of b.nodes){
        if(n.kind==='tree'&&n.hp>0)ellipse(n.x,n.y,28,29,'#265143b3');
      }
      rect(0,0,W,H,'#193c3e46');
      const dot=(n,color,r=43)=>{if(n)ellipse(n.x,n.y,r,r,color,0,'#102c2a',17)};
      dot(b.nodes.find(n=>n.kind==='crate'&&n.hp>0),'#ffda5d',59);
      dot(b.fire,b.lit?'#ff8033':'#aa7868',55);dot(b.beacon,'#59edd8');
      for(const w of b.wolves)dot(w,'#fb5f48',35);
      dot(b.player,'white',58);
      g.restore();
    }
    paint(b,t,dt,ui){
      const p=b.player,zoom=this.zoom;
      this.follow(p);
      this.shake=Math.max(0,this.shake-dt*37);
      g=this.surface.getContext('2d');
      g.setTransform(this.ratio*zoom,0,0,this.ratio*zoom,0,0);
      g.save();g.translate(-this.left+this.shake*sin(t*56),-this.top+this.shake*cos(t*48));
      g.fillStyle='#1c4238';g.fillRect(-200,-200,W+400,H+400);
      g.drawImage(this.terrain,-200,-200);
      const visible=(n)=>n.x>this.left-100&&n.x<this.left+this.viewW+100&&n.y>this.top-80&&n.y<this.top+this.viewH+235;
      const areas=b.nodes.filter(visible);
      for(let i=0;i<148;i++){
        const y=(i*83+t*19)%H;
        if(bridges.some(b=>Math.abs(y-b)<60))continue;
        const x=river(y)+sin(i*184)*50, s=4+sin(i+t*2)*4;
        line(x-s,y,x+s,y,'#b5faf1a8',1.6);
      }
      for(const n of areas)if(n.kind==='tree'&&n.hp>0){
        ellipse(n.x+29,n.y+2,66*n.size,29*n.size,'#294e392d',.17);shade(n.x,n.y,38*n.size,17*n.size,.22);
      }
      for(const a of this.bunnies){
        const d=dist(a,p),dir=d<110?Math.atan2(a.y-p.y,a.x-p.x):a.v+t*.35;
        a.moving=d<110||sin(t*1.04+a.v)>.77;
        if(!a.moving)continue;
        a.face=Math.sign(cos(dir))||1;
        const speed=dt*(d<110?158:34);
        b.move(a,cos(dir)*speed,sin(dir)*speed)
      }
      if(ui.target){
        const points=[p.x,p.y];
        for(const n of ui.target.path||[])points.push(n.x,n.y);
        points.push(ui.target.x,ui.target.y);
        g.save();g.setLineDash([3,13]);g.lineDashOffset=-t*32;
        poly(points,null,'#ffefabca',3);g.restore();
        dashed(ui.target.x,ui.target.y,18+3*sin(t*4),'#fff1b8','#ffeb8b42');
      }
      if(ui.place){
        dashed(p.x,p.y,168,'#fff2c099',null,1);
        if(ui.place.kind==='beacon'&&b.fire)dashed(b.fire.x,b.fire.y,225,'#9afbed',null,1)
      }
      if(b.lit){
        dashed(b.fire.x,b.fire.y,b.radius-20,'#ffeba584','#ffcd7312',1);
        glow(b.fire.x,b.fire.y,b.radius,'#ffa72d4b')
      }
      if(ui.focus&&!ui.place){
        ellipse(ui.focus.x,ui.focus.y,37,15,'#ffe69d56',0,'#ffeaa9',2.4)
      }
      const objects=areas.concat(b.buildings,b.wolves,this.bunnies,p).sort((a,b)=>a.y-b.y);
      for(const n of objects) {
        if(n===p){ranger(p,b,t,ui.moving);continue}
        if(n.pace){wolf(n,t);continue}
        if(!n.kind){hare(n,t);continue}
        if(n.kind==='crate'){chest(n.x,n.y,!n.hp,t);continue}
        if(['fire','trap','beacon'].includes(n.kind)){structure(n,t,b.lit);continue}
        const behind=o=>Math.abs(o.x-n.x)<61*n.size&&n.y>o.y&&n.y-o.y<162*n.size;
        const fade=n.kind==='tree'&&(behind(p)||b.wolves.some(behind));
        const off=n.shake>0?sin(n.shake*52)*n.shake*26:0;
        if(fade)g.globalAlpha=.36;
        const s=n.size,c=this.sprite(n);
        g.drawImage(c,n.x+off-74*s,n.y-172*s,148*s,202*s);g.globalAlpha=1;
      }
      const cycle=b.time%PERIOD;
      const darkness=clamp(Math.min((cycle-DAY+12)/17,(PERIOD-cycle)/9),0,1);
      const sunset=clamp(1-Math.abs(cycle-DAY+6)/12,0,1);
      const vx=this.left,vy=this.top,vw=this.viewW,vh=this.viewH;
      if(darkness<1){
        const dawn=g.createLinearGradient(vx,vy,vx+vw*.7,vy+vh);
        dawn.addColorStop(0,'#fff79c3d');dawn.addColorStop(.56,'#fff2a300');dawn.addColorStop(1,'#15543d12');
        rect(vx,vy,vw,vh,dawn);
        g.save();
        for(let i=0;i<5;i++){
          const x=vx+i*340+sin(t*.16+i)*65, w=93+sin(i)*55;
          const ray=g.createLinearGradient(x,vy,x+vh*.55,vy+vh);
          ray.addColorStop(0,'#fff9b313');ray.addColorStop(1,'#fff9d000');
          poly([x,vy,x+w,vy,x+w+vh*.64,vy+vh,x+vh*.53,vy+vh],ray)
        }
        g.restore()
      }
      if(sunset)rect(vx,vy,vw,vh,'rgba(255,116,33,'+sunset*.25+')');
      if(darkness){
        const intensity=darkness*.73;
        if(b.lit){
          const f=b.fire, r=b.radius*1.85+sin(t*11)*5;
          const dark=g.createRadialGradient(f.x,f.y,3,f.x,f.y,r);
          dark.addColorStop(0,'rgba(254,152,40,'+darkness*.34+')');
          dark.addColorStop(.42,'rgba(226,119,32,'+darkness*.19+')');
          dark.addColorStop(1,'rgba(11,22,63,'+intensity+')');rect(vx,vy,vw,vh,dark)
        }else rect(vx,vy,vw,vh,'rgba(11,22,63,'+intensity+')');
        g.save();g.globalCompositeOperation='lighter';g.globalAlpha=darkness;
        glow(p.x,p.y-30,115,'#f6ca8633');
        if(b.lit)glow(b.fire.x,b.fire.y-20,111,'#ffa13144');
        if(b.lit&&b.beacon)glow(b.beacon.x,b.beacon.y-95,80,'#70f4ee4a');
        for (const w of b.wolves)glow(w.x+w.face*26,w.y-28,14,'#ff6833c9');
        g.restore();
      }
      for(let i=0;i<55;i++){
        const x=(i*543.13+t*8)%(vw+60)-30+vx, y=(i*537.8+sin(i+t)*12)%(vh+55)-10+vy;
        const d=sin(i+t*1.5)*.8+1.4;
        if(darkness>.35)glow(x,y,d*6,'#fff4666b');
        ellipse(x,y,d,d,darkness>.35?'#ffee85da':'#fff7bf9c')
      }
      for (const n of b.buildings){
        if(n.kind==='fire' && (ui.focus!==n || ui.place)){
          const yy=n.y>p.y-16?n.y+39:n.y-83;
          label(n.x,yy,n.fuel>0?'余火 '+Math.ceil(n.fuel)+' 秒':'已熄灭',n.fuel>24?'#ffdb8e':'#ff987e',14);
        }
      }
      if(ui.place){
        const n=ui.place;
        g.save();g.globalAlpha=.79;structure(n,t,true);g.restore();
        dashed(n.x,n.y,46,n.error?'#ff6b5a':'#e9ffc3',n.error?'#ef5a4647':'#63ff9555');
        label(n.x,n.y+36,n.error||'点击或 E 放置',n.error?'#ffbcaf':'#edffc0');
      }else if(ui.focus){
        const n=ui.focus;
        const lift=(heights[n.kind]||42)*(n.size||1)+14;
        const y=(n.kind==='fire'||n.kind==='bush'||n.kind==='rock'||n.kind==='trap')&&n.y>=p.y-24?n.y+40:n.y-lift;
        const taking=dist(p,n)<=92;
        const hint=ui.hint(n);
        const shortcut=window.matchMedia('(pointer: coarse)').matches?'点击 ':'E  ';
        const txt=taking?shortcut+hint:'前往 · '+names[n.kind];
        label(clamp(n.x,vx+102,vx+vw-102),Math.max(vy+75,y),txt,taking?'#ffeda9':'#fffcdf');
        if(['tree','rock'].includes(n.kind)&&n.hp<(n.kind==='tree'?3:2)){
          const w=52;
          rect(n.x-w/2,n.y+12,w,6,'#25342d',2);
          rect(n.x-w/2+1,n.y+13,(w-2)*n.hp/(n.kind==='tree'?3:2),4,'#ffcf66',2);
        }
      }
      if(ui.marker && !ui.place){
        const n=ui.marker;
        const dx=n.x-p.x,dy=n.y-p.y,r=dist(n,p);
        if(r>215) {
          const length=Math.min(vw*.295,vh*.282,r-64);
          const angle=Math.atan2(dy,dx);
          local(p.x+dx/r*length,p.y+dy/r*length);
          g.save();g.rotate(angle);
          poly([12,0,-7,-9,-3,0,-7,9],'#ffdf82','#564118',2.2);
          g.restore();
          label(0,24,n.kind==='crate'?'巡林箱':names[n.kind],'#ffe197',13);g.restore();
        }
      }
      for(const e of this.particles) {
        e.age+=dt;
        g.save();g.globalAlpha=Math.max(0,1-e.age/(e.text?1.3:.5));
        if(e.text){
          g.font='bold 18px "Microsoft YaHei",sans-serif';g.textAlign='center';g.lineWidth=4;g.strokeStyle='#21362b';
          g.strokeText(e.text,e.x,e.y-85-e.age*50);g.fillStyle=e.color;g.fillText(e.text,e.x,e.y-85-e.age*50);
        }else{
          rect(e.x+e.age*e.vx,e.y-18+e.age*e.vy+e.age*e.age*190,5,5,e.color,1)
        }
        g.restore()
      }
      this.particles=this.particles.filter(e=>e.age<(e.text?1.3:.5));
      const vignette=g.createRadialGradient(vx+vw/2,vy+vh/2,vh*.26,vx+vw/2,vy+vh/2,Math.max(vh*.6,vw*.63));
      vignette.addColorStop(0,'#00000000');vignette.addColorStop(1,b.flash>0?'#ff452c88':'#0d221942');
      rect(vx,vy,vw,vh,vignette);
      g.restore();
      this.mapView(b);
    }
  }
  window.PineArt={Painter,icon};
})();
