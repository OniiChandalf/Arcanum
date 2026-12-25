import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {domainSpellRules,domainSpellList,domainSpellOptions,evaluateDomainSlots,prepareDomainSlot,spendDomainSlot,refreshDomainSlots,normalizeDomainSlots,domainSlotImportErrors,validateDomainSpellRules,domainSpellQuotes} from '../src/engine/domain-spells.js';
import {clericDomainRules} from '../src/engine/cleric-domains.js';
import * as R from '../src/rules.js';

const compendium=JSON.parse(await readFile(new URL('../public/compendium.json',import.meta.url),'utf8'));
const spells=new Map(compendium.filter(e=>e.kind==='spell').map(e=>[e.id,e]));

test('every PHB domain lists one spell per level 1 to 9 and links to a compendium spell',()=>{
 assert.equal(domainSpellRules.domains.length,22);
 assert.deepEqual(domainSpellRules.domains.map(d=>d.domainId).sort(),clericDomainRules.domains.map(d=>d.domainId).sort());
 assert.deepEqual(validateDomainSpellRules(domainSpellRules,new Set(spells.keys())),[]);
 // The PHB lists (pp. 185-189) agree with the domain levels carried by the compendium spells.
 for(const d of domainSpellRules.domains)for(const s of d.spells)assert.equal(spells.get(s.spellId).meta.levels[d.domainId],s.level,d.domainId+' '+s.name);
 assert.deepEqual(domainSpellList('good').map(s=>s.name),['Protection from Evil','Aid','Magic Circle against Evil','Holy Smite','Dispel Evil','Blade Barrier','Holy Word','Holy Aura','Summon Monster IX']);
 assert.equal(domainSpellList('good')[8].note,'Cast as a good spell only.');
 assert.equal(domainSpellList('magic')[0].name,"Nystul's Magic Aura");
 assert.equal(domainSpellList('magic')[0].spellId,'spell-magic-aura');
 assert.deepEqual(domainSpellList('nope'),[]);
 assert.equal(domainSpellQuotes().length,27,'4 slot rules + 22 domains, Travel spans two pages');
});

test('a domain slot holds a spell of its level or lower from either domain (PHB p. 180)',()=>{
 const o=domainSpellOptions(['good','healing'],2);
 assert.deepEqual(o.map(x=>[x.level,x.domainId,x.name]),[[2,'good','Aid'],[2,'healing','Cure Moderate Wounds'],[1,'good','Protection from Evil'],[1,'healing','Cure Light Wounds']]);
 assert.deepEqual(domainSpellOptions(['unknown'],3),[]);
 assert.deepEqual(domainSpellOptions(null,3),[]);
});

test('domain slots follow the available cleric slots and keep the stored choices',()=>{
 const slots=[{level:0,domain:0},{level:1,domain:1},{level:2,domain:1},{level:3,domain:0}];
 let raw=prepareDomainSlot(undefined,1,domainSpellOptions(['good','healing'],1).find(o=>o.name==='Cure Light Wounds'));
 assert.deepEqual(raw,{'1':{spellId:'spell-cure-light-wounds',domainId:'healing',spent:false}});
 raw=prepareDomainSlot(raw,2,domainSpellOptions(['good','healing'],2).find(o=>o.name==='Protection from Evil'));
 let rows=evaluateDomainSlots({domainIds:['good','healing'],slots,raw});
 assert.deepEqual(rows.map(r=>[r.level,r.chosen?.name,r.spent]),[[1,'Cure Light Wounds',false],[2,'Protection from Evil',false]]);
 raw=spendDomainSlot(raw,2);
 assert.equal(raw['2'].spent,true);
 assert.equal(spendDomainSlot(raw,2),null,'a used slot cannot be cast again');
 assert.equal(spendDomainSlot(raw,5),null,'an empty slot cannot be cast');
 rows=evaluateDomainSlots({domainIds:['good','healing'],slots,raw});
 assert.equal(rows[1].spent,true);
 raw=refreshDomainSlots(raw);
 assert.deepEqual(raw['2'],{spellId:'spell-protection-from-evil',domainId:'good',spent:false},'refresh keeps the preparation');
 assert.equal(refreshDomainSlots(undefined),undefined);
 assert.equal(prepareDomainSlot({'1':raw['1']},1,null),undefined,'clearing the last slot stores nothing');
 // Changing the recorded domains makes a stored choice invalid instead of silently casting it.
 rows=evaluateDomainSlots({domainIds:['war','sun'],slots,raw});
 assert.equal(rows[0].chosen,null);
 assert.match(rows[0].problem,/not from a recorded domain/);
});

test('stored domain slots are validated on import and normalised on read',()=>{
 assert.deepEqual(domainSlotImportErrors(undefined),[]);
 assert.deepEqual(domainSlotImportErrors({'3':{spellId:'spell-aid',domainId:'luck',spent:true}}),[]);
 assert.equal(domainSlotImportErrors([]).length,1);
 assert.equal(domainSlotImportErrors({'0':{spellId:'spell-aid',domainId:'luck'}}).length,1);
 assert.equal(domainSlotImportErrors({'1':{spellId:'',domainId:'luck'}}).length,1);
 assert.equal(domainSlotImportErrors({'1':{spellId:'spell-aid',domainId:'luck',spent:'yes'}}).length,1);
 assert.deepEqual(normalizeDomainSlots({'1':{spellId:'spell-aid',domainId:'luck'},'x':1,'2':null}),{'1':{spellId:'spell-aid',domainId:'luck',spent:false}});
 const ch=R.defaultCharacter();
 assert.throws(()=>R.validateImport({...ch,domainSlots:{'10':{spellId:'spell-aid',domainId:'luck'}}}),/Invalid domain spell slots/);
});

test('the cleric slot rows mark one domain slot per castable level from 1st',()=>{
 const ch={...R.defaultCharacter(),raceId:'human',baseAbilities:{str:10,dex:10,con:10,int:10,wis:13,cha:10},levels:Array.from({length:5},()=>({classId:'cleric',hpRoll:8,intAtLevel:10,skills:{}})),clericDomains:['good','healing']};
 const slots=R.spellSlots(ch,'cleric');
 // Wisdom 13 allows spells up to 3rd level (PHB p. 8: 10 + spell level).
 const rows=evaluateDomainSlots({domainIds:ch.clericDomains,slots});
 assert.deepEqual(rows.map(r=>r.level),[1,2,3]);
});
