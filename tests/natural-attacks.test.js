import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {build} from 'esbuild';
import {JSDOM,VirtualConsole} from 'jsdom';
import * as R from '../src/rules.js';
import {evaluateNaturalAttacks,naturalStrengthDamage,naturalAttackImportErrors,validateNaturalAttackRules,naturalAttackRules} from '../src/engine/natural-attacks.js';

// Rules Compendium pp. 100-101, Monster Manual pp. 6, 299, 304, Draconomicon p. 70.
const claws={id:'claws',name:'Claw',type:'claw',damage:'1d6',count:2,primary:true};
const bite={id:'bite',name:'Bite',type:'bite',damage:'1d8',count:1};
const levels=n=>Array.from({length:n},(_,i)=>({classId:'fighter',hpRoll:i?6:10,intAtLevel:10,skills:{}}));
function creature(extra={}){
 return {...R.defaultCharacter(),id:'natural-fixture',name:'Natural test',levels:levels(6),baseAbilities:{str:18,dex:14,con:12,int:10,wis:10,cha:10},hp:50,...extra};
}
const item=(id,instanceId)=>({...R.equipCatalog.find(i=>i.id===id),instanceId,quantity:1,equipped:true});
const byName=(n,name)=>n.attacks.find(a=>a.weapon.name===name);

test('rule data matches the books',()=>{
 assert.deepEqual(validateNaturalAttackRules(),[]);
 assert.deepEqual(naturalAttackRules.secondaryPenalty,{normal:-5,multiattack:-2,improvedMultiattack:0});
});

test('a sole natural weapon attacks once at full bonus with 1-1/2 times the Strength bonus',()=>{
 // BAB +11 would give a fighter +11/+6/+1 with a sword; a natural weapon gets one attack (RC 100).
 const n=R.naturalAttackStats(creature({levels:levels(11),naturalAttacks:{weapons:[{...bite,primary:true}]}}));
 const a=byName(n,'Bite');
 assert.equal(a.weapon.role,'primary');
 assert.deepEqual(a.stats.iterative,[15]);
 assert.equal(a.stats.damage,'1d8+6');
});

test('primary claws use full Strength, a secondary bite takes -5 and half Strength',()=>{
 const n=R.naturalAttackStats(creature({naturalAttacks:{weapons:[claws,bite]}}));
 assert.deepEqual(byName(n,'Claw').stats.iterative,[10,10]);
 assert.equal(byName(n,'Claw').stats.damage,'1d6+4');
 assert.equal(byName(n,'Bite').weapon.role,'secondary');
 assert.deepEqual(byName(n,'Bite').stats.iterative,[5]);
 assert.equal(byName(n,'Bite').stats.damage,'1d8+2');
 assert.ok(byName(n,'Bite').stats.attackEvaluation.modifiers.some(m=>m.sourceId==='natural:secondary'&&m.value===-5));
});

test('without a marked primary weapon the first natural weapon is primary',()=>{
 const n=R.naturalAttackStats(creature({naturalAttacks:{weapons:[{...claws,primary:false},bite]}}));
 assert.equal(byName(n,'Claw').weapon.role,'primary');
 assert.equal(byName(n,'Bite').weapon.role,'secondary');
});

test('Multiattack reduces the secondary penalty to -2, Improved Multiattack removes it',()=>{
 const feat=name=>({id:'f-'+name,name,bonusFrom:'general'});
 let n=R.naturalAttackStats(creature({feats:[feat('Multiattack')],naturalAttacks:{weapons:[claws,bite]}}));
 assert.deepEqual(byName(n,'Bite').stats.iterative,[8]);
 assert.deepEqual(n.notes,[]);
 n=R.naturalAttackStats(creature({feats:[feat('Multiattack'),feat('Improved Multiattack [Monstrous]')],naturalAttacks:{weapons:[claws,bite]}}));
 assert.deepEqual(byName(n,'Bite').stats.iterative,[10]);
 assert.equal(byName(n,'Bite').stats.damage,'1d8+2','still half Strength (Draconomicon 70)');
 // Two natural attacks do not meet the prerequisite; the sheet reports it.
 n=R.naturalAttackStats(creature({feats:[feat('Multiattack')],naturalAttacks:{weapons:[{...claws,count:1},bite]}}));
 assert.match(n.notes.join(' '),/three or more natural attacks/);
});

test('a Strength penalty applies in full and is never multiplied',()=>{
 assert.equal(naturalStrengthDamage(-1,'half'),-1);
 assert.equal(naturalStrengthDamage(-2,'one-and-a-half'),-2);
 assert.equal(naturalStrengthDamage(3,'half'),1);
 assert.equal(naturalStrengthDamage(3,'one-and-a-half'),4);
 const weak=creature({baseAbilities:{str:8,dex:10,con:10,int:10,wis:10,cha:10},naturalAttacks:{weapons:[claws,bite]}});
 assert.equal(byName(R.naturalAttackStats(weak),'Bite').stats.damage,'1d8-1');
});

test('with a manufactured weapon every natural attack is secondary and the weapon keeps its attacks',()=>{
 const ch=creature({inventory:[item('gear-longsword','sword')],naturalAttacks:{weapons:[claws,bite],withWeapons:true}});
 assert.deepEqual(R.weaponStats(ch,ch.inventory[0]).iterative,[10,5],'no two-weapon penalty on the sword (MM 299)');
 const n=R.naturalAttackStats(ch);
 assert.equal(n.combined,true);
 assert.deepEqual(byName(n,'Claw').stats.iterative,[5,5]);
 assert.equal(byName(n,'Claw').stats.damage,'1d6+2');
 // Without an equipped weapon the choice has no effect and the sheet says so.
 const bare=R.naturalAttackStats(creature({naturalAttacks:{weapons:[claws,bite],withWeapons:true}}));
 assert.equal(byName(bare,'Claw').weapon.role,'primary');
 assert.match(bare.notes.join(' '),/No manufactured weapon is equipped/);
});

test('combat options and conditions apply to natural weapons',()=>{
 const pa={id:'pa',name:'Power Attack',bonusFrom:'general'};
 // Power Attack adds its damage to natural weapon attacks although they are light (PHB 98).
 let n=R.naturalAttackStats(creature({feats:[pa],combatOptions:{powerAttack:2},naturalAttacks:{weapons:[claws]}}));
 assert.deepEqual(byName(n,'Claw').stats.iterative,[8,8]);
 assert.equal(byName(n,'Claw').stats.damage,'1d6+6');
 // Weapon Finesse: natural weapons are light weapons (PHB 102).
 n=R.naturalAttackStats(creature({baseAbilities:{str:10,dex:18,con:10,int:10,wis:10,cha:10},feats:[{id:'wf',name:'Weapon Finesse',bonusFrom:'general'}],naturalAttacks:{weapons:[claws]}}));
 assert.deepEqual(byName(n,'Claw').stats.iterative,[10,10]);
 // Grappling allows natural weapons at -4, one attack (PHB 156, RC 101).
 n=R.naturalAttackStats(creature({conditions:['grappling'],naturalAttacks:{weapons:[claws,bite]}}));
 assert.equal(byName(n,'Claw').stats.unavailable,'');
 assert.deepEqual(byName(n,'Claw').stats.iterative,[6,6]);
 assert.match(n.notes.join(' '),/only one natural weapon/);
 // Charge: +2 and a single attack.
 n=R.naturalAttackStats(creature({combatOptions:{charge:true},naturalAttacks:{weapons:[claws]}}));
 assert.deepEqual(byName(n,'Claw').stats.iterative,[12,12]);
 assert.match(n.notes.join(' '),/Single attack/);
 // Total defense: no attacks.
 n=R.naturalAttackStats(creature({combatOptions:{totalDefense:true},naturalAttacks:{weapons:[claws]}}));
 assert.match(byName(n,'Claw').stats.unavailable,/Total defense/);
 // Two-weapon fighting penalties do not reach natural attacks.
 const tw=creature({feats:[{id:'twf',name:'Two-Weapon Fighting',bonusFrom:'general'}],inventory:[item('gear-longsword','sword'),item('gear-sword-short','short')],combatOptions:{offHand:'short'},naturalAttacks:{weapons:[claws]}});
 assert.ok(!byName(R.naturalAttackStats(tw),'Claw').stats.attackEvaluation.modifiers.some(m=>String(m.sourceId).startsWith('combat:two-weapon')));
});

test('saved characters without natural weapons are unchanged and imports are validated',()=>{
 const old=creature();
 assert.equal(R.naturalAttackStats(old).attacks.length,0);
 assert.deepEqual(naturalAttackImportErrors(undefined),[]);
 assert.deepEqual(naturalAttackImportErrors({weapons:[claws,bite],withWeapons:true}),[]);
 for(const bad of [[],{weapons:[{...claws,type:'horn'}]},{weapons:[{...claws,damage:'lots'}]},{weapons:[claws,claws]},{weapons:[{...claws,count:0}]},{weapons:[{...claws,extra:1}]},{withWeapons:'yes'},{other:1}])
  assert.ok(naturalAttackImportErrors(bad).length,JSON.stringify(bad));
 const imported=R.validateImport({...creature({naturalAttacks:{weapons:[claws,bite]}})});
 assert.deepEqual(imported.naturalAttacks.weapons.map(w=>w.id),['claws','bite']);
 assert.throws(()=>R.validateImport({...creature({naturalAttacks:{weapons:[{...claws,type:'horn'}]}})}),/Invalid natural attacks/);
});

test('engine plan is independent of the sheet',()=>{
 const plan=evaluateNaturalAttacks({weapons:[bite]},{feats:[],manufactured:false});
 assert.equal(plan.weapons[0].strength,'one-and-a-half');
 const combined=evaluateNaturalAttacks({weapons:[bite],withWeapons:true},{feats:[],manufactured:true});
 assert.equal(combined.weapons[0].role,'secondary');
 assert.equal(combined.weapons[0].strength,'half');
});

// The real bundled application.
const bundle=await build({entryPoints:[new URL('../src/main.jsx',import.meta.url).pathname],bundle:true,write:false,format:'iife',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}});
const script=bundle.outputFiles[0].text;
const pause=()=>new Promise(resolve=>setTimeout(resolve,25));
async function until(fn,label){for(let i=0;i<160;i++){const value=fn();if(value)return value;await pause();}throw Error('Timed out: '+label);}
const normalize=s=>s.replace(/\s+/g,' ').trim();
const button=(document,label)=>[...document.querySelectorAll('button')].find(b=>normalize(b.textContent)===label||b.getAttribute('aria-label')===label);
function setValue(w,el,value){const proto=el.tagName==='SELECT'?w.HTMLSelectElement.prototype:w.HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,value);el.dispatchEvent(new w.Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));}

test('natural weapons can be added, rolled, combined with a weapon and removed in the app',async t=>{
 const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));vc.on('error',(...args)=>errors.push(args.join(' ')));
 const dom=new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',{url:'https://arcanum.test/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});
 const w=dom.window;w.structuredClone=structuredClone;Object.defineProperty(w,'crypto',{value:webcrypto});w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
 w.localStorage.setItem('arcanum35-v1',JSON.stringify({version:1,characters:[creature({inventory:[item('gear-longsword','sword')]})],custom:[],rolls:[],favorites:[]}));
 w.fetch=async url=>{const path=new URL(String(url),w.location.href).pathname;if(!path.endsWith('.json'))throw Error('Unexpected fetch '+path);const value=await readFile(new URL('../public'+path,import.meta.url),'utf8');return {ok:true,json:async()=>JSON.parse(value)};};
 t.after(()=>{dom.window.close();assert.deepEqual(errors,[],'no runtime errors');});
 w.eval(script);
 const document=w.document,stored=()=>JSON.parse(w.localStorage.getItem('arcanum35-v1')).characters[0];
 await until(()=>button(document,'Open character sheet'),'character card');
 button(document,'Open character sheet').click();
 await until(()=>button(document,'Combat'),'character sheet');
 button(document,'Combat').click();
 const panel=await until(()=>document.querySelector('[aria-label="Natural attacks"]'),'natural attacks panel');
 const rows=()=>[...panel.querySelectorAll('.attack-row')];
 const rolls=name=>[...rows().find(r=>r.querySelector('strong').textContent.startsWith(name)).querySelectorAll('.roll-button')].map(b=>b.textContent);
 const add=async(name,type,damage,count)=>{
  button(document,'Add natural weapon').click();
  await until(()=>panel.querySelector('input[aria-label="Natural weapon name"]'),'form');
  setValue(w,panel.querySelector('input[aria-label="Natural weapon name"]'),name);
  setValue(w,panel.querySelector('select[aria-label="Natural weapon type"]'),type);
  setValue(w,panel.querySelector('input[aria-label="Natural weapon damage"]'),damage);
  setValue(w,panel.querySelector('input[aria-label="Natural weapon count"]'),String(count));
  await pause();
  button(document,'Add').click();
  await until(()=>rows().some(r=>r.textContent.includes(name)),name+' row');
 };
 await add('Claw','claw','1d6',2);
 assert.deepEqual(rolls('Claw'),['+10','+10']);
 await add('Bite','bite','1d8',1);
 assert.deepEqual(rolls('Bite'),['+5']);
 assert.match(normalize(rows()[1].querySelector('.damage-button').textContent),/1d8\+2/);
 assert.deepEqual(stored().naturalAttacks.weapons.map(x=>[x.name,x.type,x.damage,x.count,x.primary]),[['Claw','claw','1d6',2,true],['Bite','bite','1d8',1,false]]);
 // Bad dice are refused with a message.
 button(document,'Add natural weapon').click();
 await until(()=>panel.querySelector('input[aria-label="Natural weapon damage"]'),'form');
 setValue(w,panel.querySelector('input[aria-label="Natural weapon name"]'),'Gore');
 setValue(w,panel.querySelector('input[aria-label="Natural weapon damage"]'),'lots');
 await pause();button(document,'Add').click();
 await until(()=>panel.querySelector('[role="alert"]'),'error');
 button(document,'Cancel').click();
 // Full attack with the longsword: the claws become secondary.
 [...panel.querySelectorAll('label')].find(l=>l.textContent.includes('Full attack with a manufactured weapon')).querySelector('input').click();
 await until(()=>rolls('Claw')[0]==='+5','claws secondary');
 assert.equal(stored().naturalAttacks.withWeapons,true);
 const sword=[...document.querySelectorAll('.attack-row')].find(r=>r.querySelector('strong').textContent.startsWith('Longsword'));
 assert.deepEqual([...sword.querySelectorAll('.roll-button')].map(b=>b.textContent),['+10','+5']);
 // Roll a natural attack.
 rows()[0].querySelector('.roll-button').click();
 await until(()=>normalize(document.body.textContent).includes('Claw attack 1'),'roll logged');
 button(document,'Remove natural weapon Bite').click();
 await until(()=>rows().length===1,'bite removed');
 button(document,'Remove natural weapon Claw').click();
 await until(()=>!rows().length,'claw removed');
 assert.equal(stored().naturalAttacks,undefined,'nothing left on the character');
});
