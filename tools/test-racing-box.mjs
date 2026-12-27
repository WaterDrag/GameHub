import test from 'node:test';
import assert from 'node:assert/strict';
import hra from '../server/games/racing.js';
import { makeRng } from '../shared/rng.js';
import { R } from '../shared/games/racing/const.js';
import { stavebniNahled } from '../shared/games/racing/sim.js';

function setup(count=3){
  const players=Array.from({length:count},(_,i)=>({uid:'P'+i,name:'Hráč '+i,bot:false}));
  const rng=makeRng(723),s=hra.createState({players,rng,options:{stavba:true}});
  const errors=[],ctx={players,rng,reject:(_,text)=>errors.push(text),emit(){}};
  return {s,ctx,errors,players};
}

function action(s,uid,rot=0){
  const card=s.box.find(k=>k.key===s.vybery[uid]);
  return {a:'postav',dil:card.dil,rot,rev:s.retez.length,x:s.kurzor.x,y:s.kurzor.y};
}

function choose(s,uid,ctx){
  const c=s.box.find(k=>!k.kdo&&stavebniNahled(s.trat,s.kurzor,k.dil,0).ok);
  assert.ok(c,'box má použitelný dílek');assert.equal(hra.vyberDil(s,uid,c.key,ctx),true);return c;
}

function run(){
test('Jeden společný box a atomická rezervace',()=>{
  const {s,ctx}=setup(),card=s.box[0];
  assert.equal(hra.view(s,'P0').box.length,8);
  assert.equal(hra.vyberDil(s,'P0',card.key,ctx),true);
  assert.equal(hra.vyberDil(s,'P1',card.key,ctx),false);
  assert.equal(card.kdo,'P0');assert.equal(s.vybery.P1,undefined);
  assert.equal(hra.view(s,'P0').mojeVolba,card.key);
  assert.equal(hra.view(s,'P1').box[0].kdo,'P0');
});
test('Výměna vrací původní dílek, cizí rezervace zůstane nedotčená',()=>{
  const {s,ctx}=setup(),[a,b,c]=s.box;
  hra.vyberDil(s,'P0',a.key,ctx);hra.vyberDil(s,'P1',b.key,ctx);
  assert.equal(hra.vyberDil(s,'P0',b.key,ctx),false);assert.equal(a.kdo,'P0');
  assert.equal(hra.vyberDil(s,'P0',c.key,ctx),true);assert.equal(a.kdo,null);assert.equal(c.kdo,'P0');
});
test('Neplatný dílek, pozice a otočení nezmění trať',()=>{
  const {s,ctx}=setup();choose(s,'P0',ctx);const before=JSON.stringify(s.trat);
  for(const mod of [{rot:NaN},{rot:Infinity},{rot:1.5},{rot:-1},{rot:8},{rot:4},{x:NaN},{x:1e8},{x:undefined},{rev:999},{dil:'__proto__'}]){
    hra.onAction(s,{uid:'P0'},{...action(s,'P0'),...mod},ctx);
    assert.equal(JSON.stringify(s.trat),before);assert.equal(s.polozil.P0,undefined);
  }
});
test('Otočený náhled přesně odpovídá skutečně položené trati',()=>{
  for(const rot of [0,1,2,6,7]){
    const {s,ctx}=setup();const card=s.box.find(k=>stavebniNahled(s.trat,s.kurzor,k.dil,rot).ok);assert.ok(card);
    hra.vyberDil(s,'P0',card.key,ctx);
    const p=stavebniNahled(s.trat,s.kurzor,card.dil,rot),n=s.trat.body.length;
    hra.onAction(s,{uid:'P0'},action(s,'P0',rot),ctx);
    assert.equal(s.polozil.P0,true);
    assert.deepEqual(s.trat.body.slice(n),p.body.slice(1));assert.deepEqual(s.kurzor,p.kurzor);
    assert.equal(s.retez.at(-1).rot,rot);
  }
});
test('Současné pokládání odmítne zastaralou revizi a zachová rezervaci',()=>{
  const {s,ctx}=setup();choose(s,'P0',ctx);choose(s,'P1',ctx);
  const stale=action(s,'P1');hra.onAction(s,{uid:'P0'},action(s,'P0'),ctx);
  const n=s.retez.length;hra.onAction(s,{uid:'P1'},stale,ctx);
  assert.equal(s.retez.length,n);assert.equal(s.polozil.P1,undefined);assert.ok(s.vybery.P1);
});
test('Po položení nelze znovu stavět ani měnit kartu',()=>{
  const {s,ctx}=setup();choose(s,'P0',ctx);hra.onAction(s,{uid:'P0'},action(s,'P0'),ctx);
  const n=s.retez.length;hra.onAction(s,{uid:'P0'},action(s,'P0'),ctx);assert.equal(s.retez.length,n);
  assert.equal(hra.vyberDil(s,'P0',s.box.find(k=>!k.kdo).key,ctx),false);
});
test('Časový limit zakáže hráči tah, záskok dokončí stavební fázi',()=>{
  const {s,ctx}=setup();choose(s,'P0',ctx);s.deadline=Date.now()-1;
  assert.equal(hra.vyberDil(s,'P1',s.box.find(k=>!k.kdo).key,ctx),false);
  hra.onAction(s,{uid:'P0'},action(s,'P0'),ctx);assert.equal(s.polozil.P0,undefined);
  hra.tick(s,R.DT,ctx);assert.equal(s.faze,'zavod');
});
test('Nové kolo otevře nový box bez starých rezervací',()=>{
  const {s,ctx}=setup();choose(s,'P0',ctx);s.kolo++;hra.rozdejRuce(s,ctx.rng);
  assert.deepEqual(s.vybery,{});assert.deepEqual(s.polozil,{});
  assert.ok(s.box.every(k=>k.kdo===null&&k.key.startsWith('2-')));
});
test('Klasický okruh nemá stavební box',()=>{
  const {players,ctx}=setup();const s=hra.createState({players,rng:ctx.rng,options:{stavba:false}});
  assert.equal(s.faze,'zavod');assert.deepEqual(hra.view(s,'P0').box,[]);
});
test('I bot dokončí trať s ručně otočenými dílky',()=>{
  const orig=Date.now;let clock=orig();Date.now=()=>clock;
  try{
    for(const rot of [1,2,6,7]){
      const {s,ctx,players}=setup(1),p=players[0];p.bot=true;p.botLevel='hard';
      s.cars[p.uid].bot=true;s.cars[p.uid].botLevel='hard';
      const card=s.box.find(k=>stavebniNahled(s.trat,s.kurzor,k.dil,rot).ok);assert.ok(card);
      hra.vyberDil(s,p.uid,card.key,ctx);s.kolCelkem=1;hra.onAction(s,p,action(s,p.uid,rot),ctx);
      for(let tick=0;tick<90*R.TICK&&!hra.result(s);tick++){
        clock+=1000/R.TICK;const input=hra.botThink(s,p,ctx);
        if(input)hra.onInput(s,p,{...input,seq:tick});hra.tick(s,R.DT,ctx);
      }
      assert.ok(hra.result(s),'dojetí po otočení '+rot*45);
    }
  }finally{Date.now=orig;}
});
}
run();
