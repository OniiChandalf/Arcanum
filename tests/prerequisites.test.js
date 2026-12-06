import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {evaluatePrerequisite as evaluate,validateRequirement} from '../src/engine/prerequisites.js';
import {featPrerequisiteRules as records,evaluateFeatRule,validateFeatRules,ruleForFeat} from '../src/engine/feat-rules.js';
import * as R from '../src/rules.js';
const catalog=JSON.parse(readFileSync(new URL('../public/compendium.json',import.meta.url)));
const entry=name=>catalog.find(e=>e.kind==='feat'&&e.name===name);
const owned=(name,choice)=>({id:'feat-'+R.slug(name),name,choice});
const character=(changes={})=>({...R.defaultCharacter(),...changes});

// Expected thresholds are transcribed from original PHB pages 89, 92–94,
// 98 and 100, independently of the structured record under test.
const examples=[
 ['Augment Summoning',{},0,[owned('Spell Focus','Conjuration')]],
 ['Cleave',{str:13},0,[owned('Power Attack')]],
 ['Combat Expertise',{int:13},0,[]],
 ['Dodge',{dex:13},0,[]],
 ['Great Cleave',{str:13},4,[owned('Power Attack'),owned('Cleave')]],
 ['Mobility',{dex:13},0,[owned('Dodge')]],
 ['Power Attack',{str:13},0,[]],
 ['Spring Attack',{dex:13},4,[owned('Dodge'),owned('Mobility')]],
];
for(const [name,abilities,bab,feats] of examples)test('PHB prerequisite boundaries: '+name,()=>{
 const facts={abilities,bab,feats};assert.equal(evaluateFeatRule(entry(name),facts).status,'met');
 for(const [ability,value]of Object.entries(abilities))assert.equal(evaluateFeatRule(entry(name),{...facts,abilities:{...abilities,[ability]:value-1}}).status,'unmet');
 if(bab)assert.equal(evaluateFeatRule(entry(name),{...facts,bab:bab-1}).status,'unmet');
 for(const f of feats)assert.equal(evaluateFeatRule(entry(name),{...facts,feats:feats.filter(x=>x!==f)}).status,'unmet');
});
test('Augment Summoning rejects another school and explains the actual missing choice',()=>{
 const ch=character({feats:[owned('Spell Focus','Evocation')]});
 assert.deepEqual(R.featProblems(ch,entry('Augment Summoning')),['Spell Focus (Conjuration)']);
 const report=R.featPrerequisiteReport(ch,entry('Augment Summoning'));
 assert.equal(report.trace.children[0].actual,'Evocation');assert.equal(report.rule.source.pdfPage,89);
 ch.feats.push(owned('Spell Focus','conjuration'));assert.deepEqual(R.featProblems(ch,entry('Augment Summoning')),[]);
});
test('incomplete or unknown feat identity is review-required, never silently satisfied',()=>{
 for(const feats of [[owned('Spell Focus')],[{id:'custom-focus',name:'Spell Focus',choice:'Conjuration'}]])assert.equal(R.featPrerequisiteReport(character({feats}),entry('Augment Summoning')).status,'review');
 assert.equal(ruleForFeat({...entry('Augment Summoning'),custom:true}),null);
 assert.equal(ruleForFeat({...entry('Augment Summoning'),id:'unrelated-augment-summoning'}),null);
 assert.equal(evaluateFeatRule({id:'unknown',kind:'feat',name:'Unknown'},{}).status,'review');
 assert.equal(evaluateFeatRule(entry('Augment Summoning'),{feats:[]},{phase:'continued-use'}).status,'review');
});
test('nested all/any expressions use three-state logic and retain the evaluated tree',()=>{
 const a={op:'ability',ability:'str',minimum:13},b={op:'bab',minimum:4};
 const requirement={op:'all',children:[{op:'any',children:[a,b]},{op:'ability',ability:'dex',minimum:13}]};
 assert.equal(evaluate(requirement,{abilities:{str:10,dex:13},bab:4}).status,'met');
 assert.equal(evaluate(requirement,{abilities:{str:10,dex:12},bab:4}).status,'unmet');
 assert.equal(evaluate(requirement,{abilities:{str:10,dex:13}}).status,'review');
 assert.equal(evaluate({op:'any',children:[a,b]},{abilities:{str:13}}).status,'met');
 assert.equal(evaluate(requirement,{abilities:{str:10,dex:13},bab:4}).children[0].children[0].status,'unmet');
});
test('malformed, overly deep, unsupported and incomplete facts produce review, not guessed rules',()=>{
 const invalid=[null,{op:'all',children:[]},{op:'ability',ability:'str',minimum:'13'},{op:'bab',minimum:Infinity},{op:'script',code:'throw Error()'},{op:'constructor'},{op:'__proto__'},{op:'ability',ability:'str',minimum:13,unless:'some exception'}];
 let deep={op:'bab',minimum:1};for(let i=0;i<20;i++)deep={op:'all',children:[deep]};invalid.push(deep);
 for(const rule of invalid){assert.ok(validateRequirement(rule).length);assert.equal(evaluate(rule,{}).status,'review');}
 assert.equal(evaluate({op:'ability',ability:'dex',minimum:13},{}).status,'review');
});
test('the explicit snapshot determines qualification; later BAB is not borrowed',()=>{
 const feats=[owned('Dodge'),owned('Mobility')],base=character({baseAbilities:{str:10,dex:13,con:10,int:10,wis:10,cha:10},feats});
 const at=n=>({...base,levels:Array.from({length:n},()=>({classId:'fighter',hpRoll:5,intAtLevel:10,skills:{}}))});
 assert.equal(R.featPrerequisiteReport(at(3),entry('Spring Attack')).status,'unmet');assert.equal(R.featPrerequisiteReport(at(4),entry('Spring Attack')).status,'met');
 // This is an explicitly built snapshot, not reconstruction of a saved feat's history.
});
test('prerequisite evaluation is pure and scores are monotonic at the verified thresholds',()=>{
 const ch=character(),before=structuredClone(ch);R.featPrerequisiteReport(ch,entry('Power Attack'));assert.deepEqual(ch,before);
 for(let score=1;score<=40;score++)assert.equal(evaluateFeatRule(entry('Power Attack'),{abilities:{str:score},feats:[],bab:0}).status,score>=13?'met':'unmet');
});
test('rule catalog validates and every citation, alias and source hash resolves',()=>{
 assert.deepEqual(validateFeatRules(records),[]);assert.equal(records.length,17); // 8 original + 9 Version 22B records
 const pdfs=JSON.parse(readFileSync(new URL('../src/book-pdfs.json',import.meta.url)));
 const pages=JSON.parse(readFileSync(new URL('../public/books/player-s-handbook.json',import.meta.url))).pages;
 const supplemental=JSON.parse(readFileSync(new URL('../public/book-options.json',import.meta.url)));
 for(const rule of records){
  const source=rule.source,pdf=pdfs.find(p=>p.id===source.pdfId),page=pages[source.pdfPage-1];
  assert.equal(pdf.sha256,source.pdfSha256);assert.equal(page.printedPage,source.printedPage);
  assert.equal(createHash('sha256').update(page.text).digest('hex'),source.extractedPageSha256);
  assert.ok(rule.entryIds.every(id=>[...catalog,...supplemental].some(e=>e.id===id&&e.name===rule.name)));
  assert.equal(rule.verification.sourceVerified,true);
 }
 assert.ok(validateFeatRules([...records,records[0]]).length);
});
