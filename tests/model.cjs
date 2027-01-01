// Run with node tests/model.cjs. No DOM or external package required.
const assert=require('node:assert/strict');
const {Forest,DAY,river,water,walkable,dist,route}=require('../forest.js');
let passed=0;
function test(name,run){run();console.log('PASS',name);passed++}
function advance(b,duration,dx=0,dy=0){
  for(let i=0;i<Math.round(duration*50);i++)b.tick(.02,dx,dy);
}
test('World generation is repeatable and both bridges are walkable',()=>{
  const a=new Forest(88),b=new Forest(88);
  assert.deepEqual(a.nodes,b.nodes);
  for(const y of [315,760,540]){
    assert.ok(water(river(y),y));assert.equal(walkable(river(y),y),y!==540)
  }
  assert.ok(a.nodes.every(n=>walkable(n.x,n.y)));
  assert.ok(a.nodes.filter(n=>n.kind==='tree').length>70);
});
test('Held action cooldown and resource exhaustion',()=>{
  const b=new Forest();
  const t=b.nearby;assert.equal(t.kind,'tree');
  assert.ok(b.interact(t));assert.ok(!b.interact(t));assert.equal(t.hp,2);
  advance(b,.41);b.interact(t);advance(b,.41);b.interact(t);
  assert.equal(t.hp,0);assert.equal(b.inventory.wood,4);
  advance(b,.41);assert.ok(!b.interact(t));assert.equal(b.inventory.wood,4);
  assert.ok(!b.interact(b.nodes[0]));
});
test('Every resource is reachable from camp via dry ground or a bridge',()=>{
  const b=new Forest();
  for(const node of b.nodes){
    const steps=route(b.player,node);assert.ok(steps);
    let p=b.player;
    for(const stop of steps.concat(node)){
      const count=Math.ceil(dist(p,stop)/4);
      for(let i=1;i<=count;i++){
        assert.ok(walkable(p.x+(stop.x-p.x)*i/count,p.y+(stop.y-p.y)*i/count));
      }
      p=stop;
    }
  }
  assert.equal(route(b.player,{x:river(559),y:559}),null);
});
test('Invalid positions and incomplete recipes never consume stock',()=>{
  const b=new Forest();
  assert.ok(!b.build('fire',810,830));
  b.inventory.wood=10;b.inventory.stone=10;
  assert.ok(!b.build('fire',751,740));assert.ok(!b.build('fire',1220,970));
  assert.ok(!b.build('beacon',810,830));assert.ok(!b.build('fire',822,756));
  assert.ok(b.build('fire',820,840));
  assert.equal(b.inventory.wood,6);assert.equal(b.inventory.stone,8);
  assert.ok(!b.build('fire',884,720));
  b.inventory.wood=10;b.inventory.lens=1;
  assert.ok(!b.build('beacon',813,860));
  assert.ok(b.build('beacon',900,701));assert.equal(b.inventory.lens,0);
  assert.ok(!b.interact(b.beacon));assert.equal(b.phase,'play');
});
test('Food consumption and cooking at the campfire',()=>{
  const b=new Forest();b.player.food=20;b.player.hp=52;
  assert.ok(!b.eat());
  Object.assign(b.inventory,{wood:5,stone:2,berry:3});
  assert.ok(b.eat());assert.equal(b.player.food,38);assert.ok(!b.craft('meal'));
  b.build('fire',820,840);
  assert.ok(b.craft('meal'));assert.equal(b.player.food,93);assert.equal(b.player.hp,84);
  assert.equal(b.inventory.berry,0);assert.equal(b.inventory.wood,0);
});
test('Fire expires, can be relit and does not accept free fuel',()=>{
  const b=new Forest();Object.assign(b.inventory,{wood:5,stone:2});
  b.build('fire',820,840);advance(b,105.2);assert.equal(b.lit,false);
  assert.ok(b.interact(b.fire));assert.equal(b.fire.fuel,55);assert.ok(b.lit);
  advance(b,.41);assert.ok(!b.interact(b.fire));assert.equal(b.inventory.wood,0);
});
test('Stone spear extends reach, kills in two blows and cannot be duplicated',()=>{
  const b=new Forest();Object.assign(b.inventory,{wood:5,stone:5});
  b.wolves.push({x:934,y:756,hp:68,stun:0,cool:0,pace:50,seed:2});
  b.time=DAY+1;b.nextWolf=b.time+100;
  b.attack();assert.equal(b.wolves[0].hp,68);advance(b,.5);
  assert.ok(b.craft('spear'));assert.ok(!b.craft('spear'));
  b.attack();assert.equal(b.wolves[0].hp,32);
  advance(b,.52);b.attack();assert.equal(b.kills,1);
});
test('Traps inflict damage on contact and dismantle without duplicating items',()=>{
  const b=new Forest();Object.assign(b.inventory,{wood:2,stone:1});b.build('trap',820,840);
  const trap=b.buildings[0];b.time=DAY+1;b.nextWolf=b.time+10;
  b.wolves.push({x:825,y:840,hp:68,stun:0,cool:0,pace:50,seed:2});
  advance(b,.55);assert.equal(b.kills,1);assert.equal(trap.hp,2);
  assert.ok(b.interact(trap));advance(b,.5);assert.ok(!b.interact(trap));assert.equal(b.inventory.wood,1);
});
test('Save and restore preserve subsequent deterministic movement and night spawns',()=>{
  const a=new Forest();advance(a,76);
  const b=Forest.restore(a.serialize());
  advance(a,25);advance(b,25);
  assert.equal(a.serialize(),b.serialize());assert.equal(b.wolves.length,1);
  assert.throws(()=>Forest.restore('not valid'));
});
test('Without protection wolves can end a run, the game then freezes',()=>{
  const b=new Forest();advance(b,140);
  assert.equal(b.phase,'lost');assert.equal(b.player.hp,0);
  const before=b.serialize();advance(b,10);
  assert.equal(b.serialize(),before);
});
test('First night, second dawn and live rescue signal',()=>{
  const b=new Forest();Object.assign(b.inventory,{wood:13,stone:8,lens:1});
  assert.ok(b.build('fire',820,840));assert.ok(b.build('beacon',898,713));
  assert.equal(b.goal[0],'守到天亮');advance(b,90);
  assert.ok(b.interact(b.fire));advance(b,23);
  assert.ok(b.safe);assert.ok(b.night);assert.ok(b.wolves.length>0);
  assert.ok(!b.interact(b.beacon));
  advance(b,44);assert.equal(b.day,2);assert.equal(b.night,false);assert.equal(b.wolves.length,0);
  assert.equal(b.goal[0],'发出求救信号');assert.equal(b.player.hp,100);
  assert.ok(b.interact(b.beacon));assert.equal(b.phase,'won');
});
console.log(passed,'checks passed');
