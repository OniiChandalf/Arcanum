import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as R from '../src/rules.js';
import {evaluateSkill,skillRoll} from '../src/engine/skills.js';
import {skillTaskRules,normalizeSkillContext,skillTaskOptions} from '../src/engine/skill-tasks.js';
import {modifierInputErrors} from '../src/engine/modifier-input.js';
const character=()=>({...R.defaultCharacter(),name:'Task fixture',baseAbilities:{str:10,dex:14,con:10,int:14,wis:12,cha:12},levels:Array.from({length:5},()=>({classId:'rogue',hpRoll:6,intAtLevel:14,skills:{}}))});
const ranks=(c,values)=>{c.levels[0].skills={...c.levels[0].skills,...values};return c;};
const evaluation=(c,id)=>R.derive(c).skillEvaluation[id];
const effect=(stat,value,type='untyped',extra={})=>({name:'Effect '+value,bonuses:[{stat,value,type,...extra}]});
const equip=id=>({...R.equipCatalog.find(i=>i.id===id),instanceId:id,equipped:true,quantity:1});
function roll(e,context={},random=()=>.5){const t=evaluateSkill(e,context);return skillRoll(e,context,R.rollDice('1d20'+R.signed(t.total),random));}
// Expected totals are independently calculated from PHB 63–66, 73, 78, 80, 86.
test('ordinary checks without context retain v17 ability, rank and unconditional synergy totals',()=>{
 const c=ranks(character(),{bluff:5,tumble:5,diplomacy:2});const d=R.derive(c);assert.equal(d.skills.balance.total,4);assert.equal(d.skills.diplomacy.total,5);assert.equal(d.skills.disguise.total,1);assert.equal(roll(d.skillEvaluation.balance).comparison.kind,'unknown');
});
test('Bluff to Disguise requires acting in character AND knowing one is observed',()=>{
 const c=ranks(character(),{bluff:5}),e=evaluation(c,'disguise');assert.equal(evaluateSkill(e).total,1);let t=evaluateSkill(e,{task:'act-in-character'});assert.equal(t.total,1);assert.match(t.modifiers.find(m=>m.requiredSkill==='bluff').reason,/knowing you are being observed/);assert.equal(evaluateSkill(e,{task:'act-in-character',circumstances:{observed:true}}).total,3);assert.equal(evaluateSkill(e,{task:'act-in-character',circumstances:{observed:false}}).total,1);
});
test('each verified conditional synergy requires five actual ranks, not a large skill bonus',()=>{
 for(const [skill,requires,context] of [['disguise','bluff',{task:'act-in-character',circumstances:{observed:true}}],['use-magic-device','decipher-script',{task:'scroll-check'}],['use-magic-device','spellcraft',{task:'scroll-check'}],['escape-artist','use-rope',{task:'escape-ropes'}],['survival','knowledge-geography',{task:'avoid-lost'}]]){
  const c=ranks(character(),{[requires]:4.5,[skill]:1});c.effects=[effect('skill:'+requires,30,'competence')];let t=evaluateSkill(evaluation(c,skill),context);assert.ok(t.modifiers.some(m=>m.requiredSkill===requires&&!m.applied&&m.reason.includes('5 actual ranks')));const before=t.total;c.levels[0].skills[requires]=5;t=evaluateSkill(evaluation(c,skill),context);assert.equal(t.total,before+2);
 }
});
test('Decipher Script and Spellcraft synergies stack only for scroll-related UMD checks',()=>{
 const c=ranks(character(),{'use-magic-device':3,'decipher-script':5,spellcraft:5}),e=evaluation(c,'use-magic-device');assert.equal(evaluateSkill(e).total,4);const t=evaluateSkill(e,{task:'scroll-check'});assert.equal(t.total,8);assert.equal(t.modifiers.filter(m=>m.requiredSkill&&m.applied).length,2);assert.ok(t.modifiers.filter(m=>m.requiredSkill).every(m=>m.sourceRef.pdfPage===86));
});
test('Use Rope synergy affects escaping rope bonds, not ordinary escapes or the binder bonus',()=>{
 const c=ranks(character(),{'use-rope':5,'escape-artist':2}),e=evaluation(c,'escape-artist');assert.equal(evaluateSkill(e).total,4);const t=evaluateSkill(e,{task:'escape-ropes'});assert.equal(t.total,6);assert.deepEqual(t.opposition,{skill:'use-rope',bonus:10});assert.equal(roll(e,{task:'escape-ropes'}).total,17);assert.equal(roll(e,{task:'escape-ropes'}).comparison.kind,'opposed');
});
test('geography synergy applies to avoiding loss or natural hazards but not ordinary Survival',()=>{
 const c=ranks(character(),{'knowledge-geography':5}),e=evaluation(c,'survival');assert.equal(evaluateSkill(e).total,1);for(const task of ['avoid-lost','avoid-natural-hazards'])assert.equal(evaluateSkill(e,{task}).total,3);assert.equal(evaluateSkill(e,{task:'ordinary',environment:{description:'Natural forest'}}).total,1);
});
test('typed skill bonuses still use shared stacking alongside multiple conditional synergies',()=>{
 const c=ranks(character(),{'use-magic-device':3,'decipher-script':5,spellcraft:5});c.effects=[effect('skills',2,'competence'),effect('skill:use-magic-device',4,'competence'),effect('skill:use-magic-device',-1,'luck'),effect('skill:use-magic-device',-3,'luck')];const t=evaluateSkill(evaluation(c,'use-magic-device'),{task:'scroll-check'});assert.equal(t.total,9);assert.equal(t.modifiers.filter(m=>!m.applied&&m.reason.startsWith('Does not stack')).length,2);
});
test('source-specific task applicability and activation conditions do not affect ordinary checks',()=>{
 const c=ranks(character(),{'use-magic-device':1});c.effects=[effect('skill:use-magic-device',3,'luck',{source:'Scroll ward',sourceId:'ward',skillTask:'scroll-check',condition:'prone'})];let e=evaluation(c,'use-magic-device');assert.equal(evaluateSkill(e,{task:'scroll-check'}).total,2);c.conditions=['prone'];e=evaluation(c,'use-magic-device');assert.equal(evaluateSkill(e,{task:'scroll-check'}).total,5);assert.equal(evaluateSkill(e).total,2);assert.match(evaluateSkill(e).modifiers.find(m=>m.source==='Scroll ward').reason,/Task requirement not met/);
});
test('armor and shield penalties are retained on rope escapes alongside the conditional synergy',()=>{
 const c=ranks(character(),{'escape-artist':2,'use-rope':5});c.inventory=[equip('gear-chainmail'),equip('gear-shield-heavy-steel')];const t=evaluateSkill(evaluation(c,'escape-artist'),{task:'escape-ropes'});assert.equal(t.armor,-7);assert.equal(t.total,-1);assert.equal(t.modifiers.filter(m=>m.component==='armor'&&m.applied).length,2);
});
test('bareback is an explicit source-backed context penalty; fast mount separately adds ACP and PHB DC20',()=>{
 const c=character();c.inventory=[equip('gear-chainmail')];const e=evaluation(c,'ride');assert.equal(evaluateSkill(e).total,2);assert.equal(evaluateSkill(e,{circumstances:{bareback:true}}).total,-3);const t=evaluateSkill(e,{task:'fast-mount',circumstances:{bareback:true}});assert.equal(t.total,-8);assert.equal(t.context.dc,20);assert.deepEqual(t.dcSource,{bookId:'player-s-handbook',pdfPage:80});assert.equal(t.modifiers.find(m=>m.source==='Riding bareback').sourceRef.pdfPage,80);
});
test('preview and actual roll have identical context and trace including source, DC and transient notes',()=>{
 const c=ranks(character(),{'use-magic-device':3,'decipher-script':5,spellcraft:5}),e=evaluation(c,'use-magic-device'),context={skill:'use-magic-device',task:'scroll-check',dc:18,environment:{description:'Quiet room'},target:{description:'DM confirmed scroll DC'}};
 const t=evaluateSkill(e,context),r=roll(e,context);assert.deepEqual(r.trace,t);assert.deepEqual(r.context,t.context);assert.equal(r.total,19);assert.equal(r.comparison.meets,true);assert.equal(r.trace.dcSource,'DM supplied');context.environment.description='Changed later';assert.equal(r.context.environment.description,'Quiet room');assert.equal(evaluateSkill(e).total,4);
});
test('unknown DC never declares success or failure',()=>{
 const c=ranks(character(),{'use-magic-device':1}),r=roll(evaluation(c,'use-magic-device'),{task:'scroll-check'},()=>.999);assert.equal(r.d20,20);assert.deepEqual([r.comparison.kind,r.comparison.dc,r.comparison.meets],['unknown',null,null]);assert.match(r.outcome,/DC and task adjudication required/);
});
test('known DC comparisons include equality and do not introduce natural 1/20 skill outcomes',()=>{
 const e=evaluation(character(),'balance');let r=roll(e,{dc:3},()=>0);assert.equal(r.d20,1);assert.equal(r.total,3);assert.equal(r.comparison.meets,true);r=roll(e,{dc:23},()=>.999);assert.equal(r.d20,20);assert.equal(r.total,22);assert.equal(r.comparison.meets,false);assert.equal(roll(e,{dc:22},()=>.999).comparison.meets,true);
});
test('opposed tasks remain unresolved and reject fixed DC substitution',()=>{
 const e=evaluation(character(),'disguise'),r=roll(e,{task:'act-in-character',circumstances:{observed:true},target:{description:'Guard'}});assert.equal(r.comparison.meets,null);assert.equal(r.comparison.kind,'opposed');assert.match(r.outcome,/tie rules/);assert.throws(()=>evaluateSkill(e,{task:'act-in-character',dc:10}),/opposed check/);
});
test('task state does not mutate evaluation, character storage, ranks or ordinary skill calculations',()=>{
 const c=ranks(character(),{'knowledge-geography':5}),before=structuredClone(c),e=evaluation(c,'survival'),snapshot=structuredClone(e);roll(e,{task:'avoid-lost',dc:15});assert.deepEqual(c,before);assert.deepEqual(e,snapshot);const loaded=R.validateImport(JSON.parse(JSON.stringify(c)));assert.deepEqual(loaded.levels,c.levels);assert.equal(evaluateSkill(evaluation(loaded,'survival')).total,1);assert.equal(loaded.task,undefined);
});
test('skill conditions cannot be overwritten by stale context and unknown facts or tasks are rejected',()=>{
 const c=character();c.conditions=['sickened'];const e=evaluation(c,'survival');for(const bad of [{conditions:[]},{skill:'climb'},{task:'invented'},{task:'scroll-check'},{circumstances:{observed:true}},{environment:'Forest'},{target:{description:'x',bonus:99}},{taskFacts:{navigation:true}}])assert.throws(()=>evaluateSkill(e,bad));assert.equal(evaluateSkill(e).total,-1);
});
test('validated contexts and skill-task applicability reject malformed data without disturbing legacy imports',()=>{
 const e=evaluation(character(),'ride');for(const dc of [NaN,Infinity,1.5,1001,'20'])assert.throws(()=>evaluateSkill(e,{dc}));assert.equal(evaluateSkill(e,{dc:-10}).context.dc,-10);assert.ok(modifierInputErrors({stat:'skill:ride',type:'luck',value:2,skillTask:'scroll-check'}).length);assert.ok(modifierInputErrors({stat:'skills',type:'luck',value:2,skillTask:5}).length);const c=character();c.effects=[effect('skill:ride',2,'luck',{skillTask:'fast-mount'})];const loaded=R.validateImport(c);assert.equal(evaluateSkill(evaluation(loaded,'ride'),{task:'fast-mount'}).total,4);assert.deepEqual(skillTaskOptions('skill:ride').map(t=>t.id),['ordinary','fast-mount']);
});
test('unknown shared when facts stay excluded while declared environment notes can match explicitly',()=>{
 const c=character();c.effects=[effect('skill:survival',2,'luck',{when:{'environment.description':'Known route'}}),effect('skill:survival',20,'competence',{when:{terrain:'forest'}})];const e=evaluation(c,'survival');assert.equal(evaluateSkill(e).total,1);assert.equal(evaluateSkill(e,{environment:{description:'Known route'}}).total,3);assert.equal(evaluateSkill(e,{environment:{description:'forest'}}).total,1);
});
test('trained-only restrictions remain applicable to task rolls and bonuses do not grant training',()=>{
 const c=ranks(character(),{spellcraft:5,'decipher-script':5}),e=evaluation(c,'use-magic-device');const t=evaluateSkill(e,{task:'scroll-check'});assert.equal(t.total,5);assert.equal(t.canRoll,false);assert.throws(()=>roll(e,{task:'scroll-check'}),/at least 1 actual/);
});
test('registry evidence fingerprints match uploaded PHB and selected tasks reference actual reviewed pages',()=>{
 const b=JSON.parse(readFileSync(new URL('../public/books/player-s-handbook.json',import.meta.url)));for(const p of skillTaskRules.source.pages)assert.equal(createHash('sha256').update(b.pages[p.pdfPage-1].text).digest('hex'),p.sha256);assert.equal(skillTaskRules.conditionalSynergies.length,5);assert.match(b.pages[72].text,/know that you’re being observed/);assert.match(b.pages[85].text,/checks related to scrolls/);assert.match(b.pages[79].text,/take a –5 penalty on Ride/);assert.equal(normalizeSkillContext(evaluation(character(),'ride'),{task:'fast-mount'}).context.dc,20);
});

test('normalized contexts can be saved in a roll snapshot and reevaluated without changing provenance',()=>{
 for(const [id,request] of [['survival',{}],['ride',{task:'fast-mount'}],['disguise',{task:'act-in-character',circumstances:{observed:true}}]]){const e=evaluation(character(),id),t=evaluateSkill(e,request);assert.deepEqual(evaluateSkill(e,JSON.parse(JSON.stringify(t.context))),t);}
});
