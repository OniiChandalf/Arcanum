import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateMetamagic,metamagicFeatNames,metamagicLabel,normalizeMetamagicPrepared,metamagicImportErrors,metamagicSlotUse,refreshMetamagic,validateMetamagicRules,metamagicRules,metamagicQuotes} from '../src/engine/metamagic.js';
import * as R from '../src/rules.js';

const slots=max=>Array.from({length:max+1},(_,l)=>({level:l,available:true,max:2}));
const all=metamagicRules.feats.map(f=>f.name);

test('the nine PHB metamagic feats raise the slot level by their adjustment (PHB pp. 93-102)',()=>{
 assert.deepEqual(metamagicRules.feats.map(f=>[f.name,f.adjustment]),[['Empower Spell',2],['Enlarge Spell',1],['Extend Spell',1],['Heighten Spell','heighten'],['Maximize Spell',3],['Quicken Spell',4],['Silent Spell',1],['Still Spell',1],['Widen Spell',3]]);
 const r=evaluateMetamagic({spellLevel:3,mode:'prepared',feats:['Empower Spell'],knownFeats:all,castingTime:'1 standard action',slots:slots(9)});
 assert.equal(r.slotLevel,5);assert.equal(r.effectiveLevel,3,'the spell keeps its level (RC p. 136)');
 assert.deepEqual(r.problems,[]);
 assert.equal(r.castingTime,'1 standard action');
});

test('several feats stack, the same feat counts once (RC p. 129)',()=>{
 const r=evaluateMetamagic({spellLevel:1,mode:'prepared',feats:['Still Spell','Extend Spell','Still Spell','Unknown'],knownFeats:all,castingTime:'1 standard action',slots:slots(9)});
 assert.deepEqual(r.feats,['Extend Spell','Still Spell']);
 assert.equal(r.slotLevel,3);
});

test('Heighten Spell raises the effective level used for the save DC (PHB p. 95)',()=>{
 const r=evaluateMetamagic({spellLevel:2,mode:'prepared',feats:['Heighten Spell'],heightenTo:4,knownFeats:all,castingTime:'1 standard action',slots:slots(9)});
 assert.equal(r.slotLevel,4);assert.equal(r.effectiveLevel,4);assert.equal(r.heightenTo,4);
 const both=evaluateMetamagic({spellLevel:2,mode:'prepared',feats:['Heighten Spell','Extend Spell'],heightenTo:3,knownFeats:all,castingTime:'1 standard action',slots:slots(9)});
 assert.equal(both.slotLevel,4);assert.equal(both.effectiveLevel,3);
 assert.match(evaluateMetamagic({spellLevel:2,mode:'prepared',feats:['Heighten Spell'],heightenTo:2,knownFeats:all,slots:slots(9)}).problems[0],/target level above 2/);
 assert.match(evaluateMetamagic({spellLevel:8,mode:'prepared',feats:['Heighten Spell'],heightenTo:10,knownFeats:all,slots:slots(9)}).problems[0],/at most 9/);
});

test('spontaneous casters take a full-round action and cannot quicken (RC p. 139, PHB p. 98)',()=>{
 const r=evaluateMetamagic({spellLevel:1,classId:'sorcerer',mode:'spontaneous',feats:['Extend Spell'],knownFeats:all,castingTime:'1 standard action',slots:slots(4)});
 assert.equal(r.castingTime,'1 full-round action');assert.match(r.timeNote,/RC 139/);assert.deepEqual(r.problems,[]);
 const longer=evaluateMetamagic({spellLevel:1,classId:'sorcerer',mode:'spontaneous',feats:['Extend Spell'],knownFeats:all,castingTime:'1 round',slots:slots(4)});
 assert.equal(longer.castingTime,'1 round + 1 full-round action');
 const q=evaluateMetamagic({spellLevel:0,classId:'sorcerer',mode:'spontaneous',feats:['Quicken Spell'],knownFeats:all,castingTime:'1 standard action',slots:slots(4)});
 assert.match(q.problems.join(' '),/cannot be applied to a spell cast spontaneously \(PHB 98\)/);
 const p=evaluateMetamagic({spellLevel:0,classId:'wizard',mode:'prepared',feats:['Quicken Spell'],knownFeats:all,castingTime:'1 standard action',slots:slots(4)});
 assert.deepEqual(p.problems,[]);assert.equal(p.castingTime,'1 swift action','quickened casting is a swift action (RC p. 125)');
 assert.match(evaluateMetamagic({spellLevel:0,mode:'prepared',feats:['Quicken Spell'],knownFeats:all,castingTime:'10 minutes',slots:slots(4)}).problems[0],/cannot be quickened/);
 // MM-002: 1 round is a full-round action by PHB p. 174, so it is allowed with a DM review note (RC p. 139 reads differently).
 const round=evaluateMetamagic({spellLevel:0,mode:'prepared',feats:['Quicken Spell'],knownFeats:all,castingTime:'1 round',slots:slots(4)});
 assert.deepEqual(round.problems,[]);assert.match(round.reviews[0],/PHB p\. 174.*RC 139.*MM-002/);
 assert.match(evaluateMetamagic({spellLevel:0,mode:'prepared',feats:['Quicken Spell'],knownFeats:all,castingTime:'1 minute',slots:slots(4)}).problems[0],/cannot be quickened/);
 assert.match(evaluateMetamagic({spellLevel:0,mode:'prepared',feats:['Quicken Spell'],knownFeats:all,castingTime:'2 rounds',slots:slots(4)}).problems[0],/cannot be quickened/);
 assert.deepEqual(p.reviews,[]);
 assert.deepEqual(evaluateMetamagic({spellLevel:0,mode:'prepared',feats:['Quicken Spell'],knownFeats:all,castingTime:'1 full-round action',slots:slots(4)}).problems,[]);
});

test('bards cannot use Silent Spell, unknown feats and missing slots are refused',()=>{
 assert.match(evaluateMetamagic({spellLevel:1,classId:'bard',mode:'spontaneous',feats:['Silent Spell'],knownFeats:all,castingTime:'1 standard action',slots:slots(4)}).problems[0],/cannot enhance bard spells \(PHB 100\)/);
 assert.match(evaluateMetamagic({spellLevel:1,mode:'prepared',feats:['Empower Spell'],knownFeats:[],slots:slots(4)}).problems[0],/does not have Empower Spell/);
 assert.match(evaluateMetamagic({spellLevel:3,mode:'prepared',feats:['Maximize Spell'],knownFeats:all,slots:slots(5)}).problems[0],/No level 6 spell slot/);
 assert.match(evaluateMetamagic({spellLevel:7,mode:'prepared',feats:['Quicken Spell'],knownFeats:all,slots:slots(9)}).problems[0],/above 9th level/);
 const unavailable=slots(5).map(s=>s.level===3?{...s,available:false,max:0}:s);
 assert.match(evaluateMetamagic({spellLevel:2,mode:'prepared',feats:['Still Spell'],knownFeats:all,slots:unavailable}).problems[0],/No level 3/);
});

test('feat names, labels, storage and import validation',()=>{
 assert.deepEqual(metamagicFeatNames([{name:'Toughness'},{name:'Widen Spell'},{name:'Empower Spell'}]),['Empower Spell','Widen Spell']);
 assert.equal(metamagicLabel(['Empower Spell','Heighten Spell','Still Spell'],5),'Empowered, Heightened to 5, Stilled');
 const v={id:'a',spellId:'spell-fireball',classId:'wizard',spellLevel:3,feats:['Empower Spell'],slotLevel:5};
 assert.deepEqual(normalizeMetamagicPrepared([v,{id:'b'}]),[{...v,spent:false}]);
 assert.deepEqual(metamagicImportErrors(undefined),[]);
 assert.deepEqual(metamagicImportErrors([v]),[]);
 assert.equal(metamagicImportErrors({}).length,1);
 assert.equal(metamagicImportErrors([{...v,feats:[]}]).length,1);
 assert.equal(metamagicImportErrors([{...v,slotLevel:10}]).length,1);
 assert.throws(()=>R.validateImport({...R.defaultCharacter(),metamagicPrepared:[{...v,spent:'no'}]}),/Invalid prepared metamagic spells/);
 const list=[{...v,spent:true},{...v,id:'c',spent:false},{...v,id:'d',classId:'cleric',spent:true}];
 assert.deepEqual(metamagicSlotUse(list,'wizard',5),{prepared:2,spent:1});
 assert.deepEqual(refreshMetamagic(list,'wizard').map(x=>x.spent),[false,false,true],'refreshing one class leaves the other');
 assert.deepEqual(refreshMetamagic(list).map(x=>x.spent),[false,false,false]);
 assert.equal(refreshMetamagic([]),undefined);
});

test('metamagic data is complete',()=>{
 assert.deepEqual(validateMetamagicRules(metamagicRules),[]);
 assert.equal(metamagicQuotes().length,17);
});
