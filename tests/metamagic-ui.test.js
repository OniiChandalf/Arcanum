import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {build} from 'esbuild';
import {JSDOM,VirtualConsole} from 'jsdom';
import * as R from '../src/rules.js';

// Exercise the actual React application with the actual bundled rules and catalogs.
const bundle=await build({entryPoints:[new URL('../src/main.jsx',import.meta.url).pathname],bundle:true,write:false,format:'iife',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}});
const script=bundle.outputFiles[0].text;
const pause=()=>new Promise(resolve=>setTimeout(resolve,25));
async function until(fn,label){for(let i=0;i<160;i++){const value=fn();if(value)return value;await pause();}throw Error('Timed out: '+label);}
const normalize=s=>s.replace(/\s+/g,' ').trim();
const button=(document,label)=>[...document.querySelectorAll('button')].find(b=>normalize(b.textContent)===label||b.getAttribute('aria-label')===label);
function caster(classId,feats,spells){
 const ch=R.defaultCharacter();
 return {...ch,id:'meta-fixture',name:'Meta test',raceId:'human',levels:Array.from({length:5},(_,i)=>({classId,hpRoll:i?3:4,intAtLevel:16,skills:{}})),baseAbilities:{str:8,dex:12,con:12,int:16,wis:10,cha:16},hp:20,
  feats:feats.map(name=>({id:'feat-'+name.toLowerCase().replace(/ /g,'-'),name,bonusFrom:'general'})),
  spells:spells.map(id=>({id,classId,level:1,prepared:classId==='wizard'?1:0,spent:0}))};
}
const dialog=(document,name)=>document.querySelector(`[role="dialog"][aria-label="Metamagic: ${name}"]`);
const check=(dlg,feat)=>[...dlg.querySelectorAll('label')].find(l=>l.textContent.includes(feat)).querySelector('input');

async function app(t,ch){
 const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));vc.on('error',(...args)=>errors.push(args.join(' ')));
 const dom=new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',{url:'https://arcanum.test/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});
 const w=dom.window;w.structuredClone=structuredClone;Object.defineProperty(w,'crypto',{value:webcrypto});w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
 w.localStorage.setItem('arcanum35-v1',JSON.stringify({version:1,characters:[ch],custom:[],rolls:[],favorites:[]}));
 w.fetch=async url=>{const path=new URL(String(url),w.location.href).pathname;if(!path.endsWith('.json'))throw Error('Unexpected fetch '+path);const value=await readFile(new URL('../public'+path,import.meta.url),'utf8');return {ok:true,json:async()=>JSON.parse(value)};};
 t.after(()=>{dom.window.close();assert.deepEqual(errors,[],'no runtime errors');});
 w.eval(script);
 await until(()=>button(w.document,'Open character sheet'),'character card');
 button(w.document,'Open character sheet').click();
 const tab=()=>[...w.document.querySelectorAll('.sheet-tabs button')].find(b=>b.textContent.startsWith('Spells & powers'));
 await until(tab,'character sheet');
 tab().click();
 const stored=()=>JSON.parse(w.localStorage.getItem('arcanum35-v1')).characters[0];
 return {w,document:w.document,stored};
}


test('a wizard prepares an empowered spell in a higher slot, casts it and refreshes it',async t=>{
 const {w,document,stored}=await app(t,caster('wizard',['Empower Spell','Heighten Spell'],['spell-magic-missile','spell-sleep']));
 await until(()=>button(document,'Metamagic Magic Missile'),'metamagic button');
 button(document,'Metamagic Magic Missile').click();
 const dlg=await until(()=>dialog(document,'Magic Missile'),'dialog');
 assert.ok(button(document,'Prepare with metamagic').disabled,'no feat chosen yet');
 check(dlg,'Empower Spell').click();
 await until(()=>normalize(dlg.textContent).includes('Uses a level 3 slot'),'slot level');
 assert.match(normalize(dlg.textContent),/No save/);
 button(document,'Prepare with metamagic').click();
 await until(()=>stored().metamagicPrepared?.length===1,'stored preparation');
 const v=stored().metamagicPrepared[0];
 assert.deepEqual({spellId:v.spellId,classId:v.classId,spellLevel:v.spellLevel,feats:v.feats,slotLevel:v.slotLevel,spent:v.spent},{spellId:'spell-magic-missile',classId:'wizard',spellLevel:1,feats:['Empower Spell'],slotLevel:3,spent:false});
 const list=await until(()=>document.querySelector('[aria-label="Metamagic preparations"]'),'prepared list');
 assert.match(normalize(list.textContent),/Empowered · level 1 spell in a level 3 slot · No save/);
 button(document,'Cast metamagic Magic Missile').click();
 await until(()=>stored().metamagicPrepared[0].spent,'spent');
 assert.ok(button(document,'Remove metamagic Magic Missile').disabled,'a cast preparation stays until refresh');
 button(document,'Refresh spells').click();
 await until(()=>stored().metamagicPrepared[0].spent===false,'refreshed');
 // Heighten Spell: the DC uses the heightened level. Sleep heightened to 3rd: 10 + 3 + Int 3.
 button(document,'Metamagic Sleep').click();
 const d2=await until(()=>dialog(document,'Sleep'),'sleep dialog');
 check(d2,'Heighten Spell').click();
 const sel=await until(()=>d2.querySelector('select[aria-label="Heighten to level"]'),'heighten select');
 sel.value='3';sel.dispatchEvent(new w.Event('change',{bubbles:true}));
 await until(()=>normalize(d2.textContent).includes('Uses a level 3 slot')&&normalize(d2.textContent).includes('DC 16'),'heightened DC');
 button(document,'Prepare with metamagic').click();
 await until(()=>stored().metamagicPrepared?.length===2,'second preparation');
 assert.equal(stored().metamagicPrepared[1].heightenTo,3);
 // Both level 3 slots (1 + Int bonus) are now taken.
 button(document,'Metamagic Sleep').click();
 const d3=await until(()=>dialog(document,'Sleep'),'third dialog');
 check(d3,'Empower Spell').click();
 await until(()=>!button(document,'Prepare with metamagic').disabled,'enabled');
 button(document,'Prepare with metamagic').click();
 await new Promise(r=>setTimeout(r,200));
 assert.equal(stored().metamagicPrepared.length,2,'no third level 3 preparation');
});

test('a sorcerer casts with metamagic from a higher slot as a full-round action and cannot quicken',async t=>{
 const {document,stored}=await app(t,caster('sorcerer',['Extend Spell','Quicken Spell'],['spell-magic-missile','spell-sleep']));
 await until(()=>button(document,'Metamagic Magic Missile'),'metamagic button');
 button(document,'Metamagic Magic Missile').click();
 const dlg=await until(()=>dialog(document,'Magic Missile'),'dialog');
 check(dlg,'Quicken Spell').click();
 await until(()=>normalize(dlg.textContent).includes('cannot be applied to a spell cast spontaneously'),'quicken refused');
 assert.ok(button(document,'Cast with metamagic').disabled);
 check(dlg,'Quicken Spell').click();
 check(dlg,'Extend Spell').click();
 await until(()=>normalize(dlg.textContent).includes('Casting time 1 full-round action'),'full-round');
 button(document,'Cast with metamagic').click();
 await until(()=>stored().slotUsed?.['sorcerer:2']===1,'level 2 slot used');
 // Sleep has a casting time of 1 round: spontaneous metamagic adds a full-round action (RC p. 139).
 button(document,'Metamagic Sleep').click();
 const d2=await until(()=>dialog(document,'Sleep'),'sleep dialog');
 check(d2,'Extend Spell').click();
 await until(()=>normalize(d2.textContent).includes('Casting time 1 round + 1 full-round action'),'longer casting time');
 assert.match(normalize(d2.textContent),/Duration 10 min\./,'Extend Spell doubles 1 min./level at caster level 5');
});
