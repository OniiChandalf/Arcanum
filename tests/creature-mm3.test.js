// Monster Manual III creature data (CRE-007): the committed file regenerates
// from its sources, official errata come from a separate errata document,
// the rules-text precedence settles check flags through rulings, and the
// data is marked as not sample-reviewed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {buildCreatureFile,loadCreatureInputs,serializeCreatureFile,outputPath} from '../scripts/creatures/build-creatures.mjs';
import {quotedLines,statBlockChangeLines,splitEntries,applyDocumentErrata,checkErrataDocument} from '../scripts/creatures/errata-document.mjs';
import {validateCreatureFile,validateCreatureImport} from '../src/engine/creatures.js';
import {CLASSIC_LABELS} from '../src/engine/creature-statblock.js';

const inputs=await loadCreatureInputs('monster-manual-iii');
const committedText=await readFile(new URL('../'+outputPath('monster-manual-iii'),import.meta.url),'utf8');
const committed=JSON.parse(committedText);
const fresh=buildCreatureFile(inputs);
const get=id=>fresh.creatures.find(c=>c.id==='monster-manual-iii.'+id);
const sha=s=>createHash('sha256').update(s).digest('hex');

test('the committed Monster Manual III file is valid and regenerates exactly', ()=>{
 assert.deepEqual(validateCreatureImport(inputs.config),[]);
 assert.deepEqual(validateCreatureFile(committed),[]);
 assert.equal(serializeCreatureFile(fresh),committedText);
 assert.equal(fresh.creatures.length,121);
 assert.deepEqual(fresh.checkRules,{ruleSet:'dnd-3.5',mode:'rules'});
});

test('without a second source the second reading verifies the text; no creature is sample-reviewed yet', ()=>{
 const v=fresh.summary.verification;
 assert.deepEqual(v.secondSource,{none:121});
 assert.deepEqual(v.secondReading,{agree:111,differs:10});
 assert.deepEqual(v.pageReview,{none:121});
 assert.deepEqual(inputs.config.pageReviews,[]);
 assert.match(inputs.config.scope,/no creature of this file is sample-reviewed yet/);
 for(const c of fresh.creatures)assert.equal(c.verification.pageReview,'none');
 // Each line the second reading reads differently is settled by a ruling
 // that says what the page image shows.
 const larva=get('mindshredder-larva');
 assert.equal(larva.status,'ruled');
 assert.match(larva.rulings[0].rule,/Page image checked/);
});

test('rules-text precedence: flags become rulings; a kept printed value names its exception', ()=>{
 assert.equal(inputs.config.precedence.rule,'rules-text');
 const counts=fresh.creatures.reduce((m,c)=>(m[c.status]=(m[c.status]||0)+1,m),{});
 assert.deepEqual(counts,{consistent:101,ruled:20});
 const mummy=get('salt-mummy');
 assert.deepEqual(mummy.checks.flags.map(f=>[f.id,f.expected,f.actual]),[['hp-bonus',48,36]]);
 assert.match(mummy.rulings[0].exception,/errata of 07\/12\/2006/);
 // A ruling without its exception stops the build.
 const rulings=inputs.config.rulings.map(r=>r.id==='cre-008.salt-mummy'?(({exception,...x})=>x)(r):r);
 assert.throws(()=>buildCreatureFile({...inputs,config:{...inputs.config,rulings}}),/names its exception: cre-008\.salt-mummy/);
 // A corrected misprint reading clears the flags it caused (necronaut).
 const necronaut=get('necronaut');
 assert.equal(necronaut.rulings[0].decision,'corrected');
 assert.deepEqual(necronaut.checks.flags,[]);
});

test('adjustments from the creature text: saves, grapple, reach and template feats', ()=>{
 const adjusted=id=>get(id).checks.adjusted.map(a=>`${a.check}:${a.adjustment}:${a.value}`);
 assert.deepEqual(adjusted('boneclaw'),['space-reach:boneclaw-reaching-claws:20']);
 assert.ok(adjusted('chelicera').includes('grapple:chelicera-grapple-dexterity:2'));
 assert.ok(adjusted('voidmind-grimlock').includes('feat-count:voidmind-template-feats:2'));
 assert.deepEqual(get('living-blasphemy').checks.flags,[]);
 // A reach adjustment only works on the space-reach check.
 const bad=structuredClone(inputs.config);
 bad.adjustments.find(a=>a.id==='runehound-extended-reach').checks=['grapple'];
 assert.ok(validateCreatureImport(bad).some(e=>/reach \(feet, a multiple of 5, on the space-reach check only\)/.test(e)));
 const odd=structuredClone(inputs.config);
 odd.adjustments.find(a=>a.id==='runehound-extended-reach').reach=12;
 assert.ok(validateCreatureImport(odd).some(e=>/: reach/.test(e)));
});

test('the errata document: 07/12/2006 version, every heading and stat block passage accounted for', ()=>{
 const doc=inputs.errataDocument;
 assert.equal(doc.kind,'errata-document');
 assert.equal(doc.bookId,'monster-manual-iii');
 assert.equal(doc.build.source.member,'MM3_Errata07122006.pdf');
 assert.match(doc.pages[0].text,/07\/12\/2006/);
 assert.doesNotThrow(()=>checkErrataDocument(doc,inputs.config));
 // A heading or passage left out is found.
 const fewer={...inputs.config,errataHeadings:inputs.config.errataHeadings.slice(1)};
 assert.throws(()=>checkErrataDocument(doc,fewer),/headings, errataHeadings lists/);
 const notApplied=inputs.config.errataDocument.statBlocksNotApplied.slice(1);
 assert.throws(()=>checkErrataDocument(doc,{...inputs.config,errataDocument:{...inputs.config.errataDocument,statBlocksNotApplied:notApplied}}),/stat block passages/);
 assert.equal(fresh.summary.errataApplied,54);
 // A document erratum without the document is refused.
 assert.throws(()=>buildCreatureFile({...inputs,errataDocument:null}),/errata document/i);
});

// A two-page errata document invented for the unit tests.
const page1='Book Errata\nPage 9: Fen Lurker\nChanges to the stat block for the fen\nlurker:\nInitiative: +3\nSkills: Hide +9, Swim +12\nAbilities: Dex 16\nPage 10: Reed Hound\nThe reed hound should have the extraplanar subtype.';
const doc={id:'test-errata',kind:'errata-document',bookId:'test-book',pages:[{pdfPage:1,printedPage:1,text:page1}]};
const src=quote=>({bookId:'test-errata',pdfPage:1,printedPage:1,extractedPageSha256:sha(page1),quote,section:'test'});
const texts=()=>({...Object.fromEntries(CLASSIC_LABELS.map(l=>[l,'—'])),'Initiative':'+1','Skills':'Hide +7, Listen +5, Swim +12','Abilities':'Str 12, Dex 12, Con 10, Int 3, Wis 10, Cha 6','Special Qualities':'Blindsight, darkvision 60 ft., scent','Feats':'Alertness, Stealthy'});

test('errata document quotes span whole page lines and are read into stat block lines', ()=>{
 const q=src('Changes to the stat block for the fen lurker: Initiative: +3 Skills: Hide +9, Swim +12 Abilities: Dex 16');
 assert.equal(quotedLines(doc,q,'t').length,5);
 assert.throws(()=>quotedLines(doc,src('stat block for the fen lurker:'),'t'),/does not span whole page lines/);
 assert.throws(()=>quotedLines(doc,{...q,extractedPageSha256:'0'.repeat(64)},'t'),/page changed/);
 assert.throws(()=>quotedLines(doc,{...q,bookId:'other'},'t'),/cites another document/);
 const read=statBlockChangeLines(doc,{id:'t',sources:[q]});
 assert.deepEqual(read,{kind:'changes',name:'the fen lurker',fields:[{line:'Initiative',text:'+3'},{line:'Skills',text:'Hide +9, Swim +12'},{line:'Abilities',text:'Dex 16'}]});
 assert.deepEqual(splitEntries('Hide +7, Knowledge (arcana, nature) +4, Spot +2'),['Hide +7','Knowledge (arcana, nature) +4','Spot +2']);
});

test('document errata change whole lines, named entries, list entries and subtypes', ()=>{
 const q=src('Changes to the stat block for the fen lurker: Initiative: +3 Skills: Hide +9, Swim +12 Abilities: Dex 16');
 const errata=[
  {id:'e1',op:'statBlockChanges',entries:['Skills','Abilities'],sources:[q]},
  {id:'e2',op:'entryChanges',edits:[{line:'Size and Type',addSubtype:'Extraplanar'},{line:'Special Qualities',remove:'Blindsight',add:'Blindsight 60 ft.'},{line:'Feats',remove:'Stealthy'},{line:'Feats',add:'Dodge'}],sources:[src('The reed hound should have the extraplanar subtype.')]}
 ];
 const r=applyDocumentErrata(texts(),'Medium Animal (Aquatic)',errata,doc,CLASSIC_LABELS);
 assert.equal(r.texts.Initiative,'+3');
 assert.equal(r.texts.Skills,'Hide +9, Listen +5, Swim +12');
 assert.equal(r.texts.Abilities,'Str 12, Dex 16, Con 10, Int 3, Wis 10, Cha 6');
 assert.equal(r.typeLine,'Medium Animal (Aquatic, Extraplanar)');
 // A replaced entry keeps its place; a new feat takes its alphabetical place.
 assert.equal(r.texts['Special Qualities'],'Blindsight 60 ft., darkvision 60 ft., scent');
 assert.equal(r.texts.Feats,'Alertness, Dodge');
 assert.deepEqual(r.entries.map(e=>[e.id,e.changes.length]),[['e1',3],['e2',4]]);
 assert.equal(r.entries[0].changes.find(c=>c.line==='Skills').how,'entries');
 // Errors: an entry the line lacks, a change that changes nothing, a subtype twice.
 assert.throws(()=>applyDocumentErrata({...texts(),Skills:'Listen +5'},'Medium Animal',[errata[0]],doc,CLASSIC_LABELS),/names an entry the Skills line does not have/);
 assert.throws(()=>applyDocumentErrata({...texts(),Initiative:'+3',Skills:'Hide +9, Swim +12',Abilities:'Dex 16'},'Medium Animal',[{...errata[0],entries:[]}],doc,CLASSIC_LABELS),/does not change the line/);
 assert.throws(()=>applyDocumentErrata(texts(),'Medium Animal (Extraplanar)',[{...errata[1],edits:[errata[1].edits[0]]}],doc,CLASSIC_LABELS),/already has/);
 assert.throws(()=>applyDocumentErrata(texts(),'Medium Animal',[{...errata[1],edits:[{line:'Feats',remove:'Toughness'}]}],doc,CLASSIC_LABELS),/does not have once/);
});
