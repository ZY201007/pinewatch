const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 const pg=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
 const errors=[];
 pg.on('pageerror',e=>{errors.push(String(e));console.error(e.stack)});
 pg.on('console',m=>{if(m.type()==='error')console.error(m.text())});
 await pg.addInitScript(()=>{
    let raf=0,now=null,queue=[];
    window.requestAnimationFrame=f=>{queue.push(f);return ++raf};
    window.advance=ms=>{
      if(now===null)now=performance.now();
      while(ms>0){const d=Math.min(ms,55);ms-=d;now+=d;const old=queue;queue=[];old.forEach(f=>f(now));}
    }
 });
 const snap=async n=>process.env.PINE_SCREENSHOTS && pg.screenshot({path:path.join(process.env.PINE_SCREENSHOTS,n+'.png')});
 const tick=async ms=>pg.evaluate(n=>window.advance(n),ms);
 const key=async k=>{await pg.keyboard.press(k);await tick(55)};
 const state=async()=>pg.evaluate(()=>{dispatchEvent(new Event('pagehide'));return JSON.parse(localStorage.getItem('pinewatch.save.v1'))});
 const point=async (x,y)=>{
   const s=await state(),p=s.player,z=1.2;
   const sx=720+(x-p.x)*z, sy=477+(y-p.y)*z;
   assert.ok(sx>0&&sx<1440&&sy>0&&sy<900,'Target off map '+[sx,sy,x,y,p.x,p.y]);
   const at=await pg.evaluate(({x,y})=>document.elementFromPoint(x,y).id,{x:sx,y:sy});
   assert.equal(at,'forest','Blocked click at '+[sx,sy,x,y]);
   await pg.mouse.click(sx,sy);
 };
 const walk=async(x,y,t=3100)=>{
   await point(x,y);await tick(t);
   const s=await state();
   return s;
 };
 try{
   await pg.goto(process.argv[2] || pathToFileURL(path.resolve(__dirname,'../index.html')).href);
   await tick(100);await snap('camp');
   await pg.keyboard.down('e');await tick(1200);await pg.keyboard.up('e');
   assert.equal((await state()).inventory.wood,4);
   await walk(955,785,1300);
   assert.equal((await state()).inventory.stone,3);
   await key('1');await point(819,821);await tick(200);
   assert.equal((await state()).buildings[0].kind,'fire');await snap('fire');
   await walk(937,623,2200);await walk(1050,644,1400);
   await walk(858,594,1100);await walk(682,643,1900);await walk(575,753,1900);await walk(600,909,1900);
   const supply=await walk(819,810,1900);
   assert.equal(supply.inventory.berry,3);
   assert.ok(supply.buildings[0].fuel>140);
   await walk(1190,760,3200);await walk(1520,760,2500);await snap('east');
   await walk(1780,570,2300);
   assert.equal((await state()).inventory.lens,1);
   await walk(1280,760,3350);await walk(1020,760,2200);await walk(855,755,1800);
   await key('3');await point(843,665);await tick(900);
   assert.equal((await state()).buildings[1].kind,'beacon');await snap('signal');
   await key('f');await key('t');await key('t');
   let t=(await state()).time; await tick((115-t)*250);await snap('night');
   assert.ok((await state()).wolves.length>0);assert.equal((await state()).player.hp,100);
   await tick(10400);await snap('dawn');
   await walk(843,650,350);await snap('won');
   assert.equal((await state()).phase,'won');
   await pg.locator('[data-action=restart]').evaluate(el=>el.click());await tick(200);
   await key('t');await key('t');await tick(39000);await snap('loss');
   assert.equal((await state()).phase,'lost');
   await pg.locator('[data-action=restart]').evaluate(el=>el.click());await tick(200);
   await pg.mouse.click(638,398);await tick(1250);
   await walk(955,785,1300);await key('1');await point(819,821);await tick(550);
   await pg.locator('#navigate').evaluate(el=>el.click());await tick(6200);
   assert.equal((await state()).inventory.lens,1);
   await pg.locator('#navigate').evaluate(el=>el.click());await tick(6200);
   const saved=await state();assert.ok(Math.hypot(saved.player.x-819,saved.player.y-821)<10);
   await pg.reload();await tick(100);assert.ok(await pg.locator('#dialog[open]').isVisible());
   await pg.locator('[data-action=back].primary').evaluate(el=>el.click());await tick(120);
   assert.equal((await state()).inventory.lens,1);
   assert.deepEqual(errors,[]);console.log('UI PASS: survival, rescue, defeat, restart, navigation, save and resume')
 }catch(e){console.error(e.stack);await snap('issue');process.exitCode=1}
 finally{await browser.close()}
})();
