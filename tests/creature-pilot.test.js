import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildCreatureFile as buildMonsterPilot,loadCreatureInputs,serializeCreatureFile as serializePilot,outputPath} from '../scripts/creatures/build-creatures.mjs';
const OUTPUT=outputPath('monster-manual');
import {validateCreatureFile,validateCreatureImport,validateCreatureRecord,lineOnPages} from '../src/engine/creatures.js';

const inputs=await loadCreatureInputs('monster-manual');
const committed=JSON.parse(await readFile(new URL('../'+OUTPUT,import.meta.url),'utf8'));
const fresh=buildMonsterPilot(inputs);
const get=(data,name)=>data.creatures.find(c=>c.name===name);
const page=n=>inputs.book.pages[n-1].text;

test('the committed Monster Manual creature file is valid and regenerates exactly', ()=>{
 assert.deepEqual(validateCreatureImport(inputs.config),[]);
 assert.deepEqual(validateCreatureFile(committed),[]);
 assert.equal(serializePilot(fresh),serializePilot(committed));
 assert.equal(committed.precedence,'statistics-block');
 assert.ok(committed.summary.creatures>=250);
 assert.equal(committed.summary.secondSourceDiffers,0);
});

test('every creature cites fingerprinted pages and has a second source', ()=>{
 for(const c of committed.creatures){
  assert.match(c.source.extractedPageSha256,/^[0-9a-f]{64}$/);
  assert.ok(c.secondSource.entryId);
  assert.equal(c.secondSource.kind,'srd');
  assert.equal(c.status==='review',Boolean(c.reviewReasons));
 }
});

test('printed lines are verified against page text; altered text is not found', ()=>{
 const ghaele=get(committed,'Ghaele');
 const pages=page(94)+' '+page(95);
 assert.ok(lineOnPages(ghaele.lines['Special Qualities'].text,pages));
 assert.ok(!lineOnPages(ghaele.lines['Special Qualities'].text.replace('resistance 28','resistance 18'),pages));
 assert.ok(!lineOnPages('Fort +9, Ref +8, Will +11',pages));
});

test('fields broken across a page and wrapped level adjustments are read whole', ()=>{
 assert.match(get(committed,'Ghaele').lines['Special Qualities'].text,/dark- vision 60 ft\..*spell resistance 28, tongues$/);
 assert.equal(get(committed,'Ghaele').secondSource.agreement,'explained');
 assert.equal(get(committed,'Dust Mephit').lines['Level Adjustment'].text,'+3 (cohort)');
});

test('SRD differences: editorial rules, reviewed corrections and the statistics they feed', ()=>{
 const balor=get(committed,'Balor');
 assert.ok(balor.secondSource.differences.every(d=>d.classification?.kind==='srd-editorial'));
 assert.ok(balor.statistics.subtypes.includes('Tanar’ri'));
 const seaHag=get(committed,'Sea Hag');
 assert.equal(seaHag.lines['Size and Type'].text,'Medium Monstrous Humanoid (A uatic)');
 assert.deepEqual(seaHag.statistics.subtypes,['Aquatic']);
 const xill=get(committed,'Xill');
 assert.equal(xill.secondSource.differences[0].classification.kind,'printing');
 assert.ok(xill.checks.pass.includes('initiative'));
 assert.ok(xill.statistics.feats.some(f=>f.name==='Multiweapon Fighting'));
});

test('an unexplained SRD difference sends the creature to review; stale or wrong entries fail the build', ()=>{
 const config=structuredClone(inputs.config);
 config.srdComparison.reviewed=config.srdComparison.reviewed.filter(r=>r.target!=='monster-manual.grimlock');
 const grimlock=get(buildMonsterPilot({...inputs,config}),'Grimlock');
 assert.equal(grimlock.status,'review');
 assert.deepEqual(grimlock.reviewReasons,['SRD difference (Organization)']);
 assert.equal(grimlock.secondSource.agreement,'differs');
 const stale=structuredClone(inputs.config);
 stale.srdComparison.reviewed.push({target:'monster-manual.owlbear',line:'Feats',kind:'srd-wording',note:'test'});
 assert.throws(()=>buildMonsterPilot({...inputs,config:stale}),/no longer occurs/);
 const wrong=structuredClone(inputs.config);
 wrong.srdComparison.reviewed.find(r=>r.target==='monster-manual.tendriculos').corrected='Alertness, Iron Will, Power Attack, Stealth';
 assert.throws(()=>buildMonsterPilot({...inputs,config:wrong}),/does not equal the SRD line/);
});

test('official errata: replaced stat blocks, bonus feats and interpretations', ()=>{
 const deinonychus=get(committed,'Deinonychus');
 const erratum=deinonychus.errata[0];
 assert.equal(erratum.op,'replaceStatBlock');
 assert.equal(erratum.source.pdfPage,331);
 assert.ok(erratum.changes.length);
 const pseudodragon=get(committed,'Pseudodragon');
 assert.ok(pseudodragon.statistics.feats.some(f=>f.name==='Weapon Finesse'&&f.bonus));
 assert.ok(get(unruled(),'Bat Swarm').reviewReasons.includes('errata interpretation (mm-2006.swarm.bat-swarm)'));
 assert.ok(get(committed,'Bat Swarm').rulings.some(r=>r.id==='cre-003.bat-swarm.errata'&&r.decidedBy==='owner-general-rule'));
 assert.ok(committed.excluded.some(e=>e.name==='monster-manual.gelatinous-cube'&&/errata target out of scope/.test(e.reason)));
});

test('checks flag printed inconsistencies without changing values; adjustments cite the description', ()=>{
 // Without the owner's rulings the flags are review reasons.
 const golem=get(unruled(),'Iron Golem');
 assert.equal(golem.status,'review');
 assert.ok(golem.reviewReasons.includes('check flag (base-attack)'));
 assert.equal(golem.statistics.baseAttack,12);
 const nightwing=get(unruled(),'Nightwing');
 assert.ok(nightwing.checks.adjusted.some(a=>a.adjustment==='nightshade-desecrating-aura'&&a.check==='save-will'));
 // The grapple bonus carries the aura's +2 as an interpretation for the DM.
 assert.deepEqual(nightwing.reviewReasons,['adjustment interpretation (nightshade-desecrating-aura-grapple)']);
 assert.ok(nightwing.checks.pass.includes('grapple'));
 // With them, the printed values stand and the flags stay recorded.
 const ruledGolem=get(committed,'Iron Golem');
 assert.equal(ruledGolem.status,'ruled');
 assert.equal(ruledGolem.statistics.baseAttack,12);
 assert.equal(ruledGolem.checks.flags.length,3);
 assert.deepEqual(ruledGolem.rulings.map(r=>[r.id,r.decision]),[['cre-003.iron-golem','printed-stands']]);
 for(const name of ['Nymph','Phasm','Night Hag'])assert.equal(get(committed,name).status,'consistent',name);
});

test('record validation rejects inconsistent records', ()=>{
 const record=structuredClone(get(committed,'Nymph'));
 assert.deepEqual(validateCreatureRecord(record,'monster-manual'),[]);
 record.checks.flags.push({id:'save-fort',expected:1,actual:2});
 record.checks.summary.flag++;
 assert.ok(validateCreatureRecord(record,'monster-manual').some(e=>/consistent despite a flag|listed twice/.test(e)));
 const bad=structuredClone(get(committed,'Nymph'));
 bad.statistics.size='Big';
 bad.lines['Size and Type'].pdfPage=12;
 const errors=validateCreatureRecord(bad,'monster-manual');
 assert.ok(errors.some(e=>/size/.test(e)));
 assert.ok(errors.some(e=>/line page not cited/.test(e)));
});

test('review fixes: text errata with stat block effects, scope of errata targets and the errata heading index', ()=>{
 for(const name of ['Angel, Astral Deva','Angel, Planetar','Angel, Solar','Couatl','Succubus','Efreeti','Magma Mephit','Night Hag','Ogre Mage','Titan']){
  const c=committed.creatures.find(x=>x.name===name||x.heading.toLowerCase()===name.toLowerCase());
  assert.ok(c,name);
  assert.ok(c.statistics.specialQualities.includes('change shape'),name);
  assert.ok(c.errata.some(e=>e.op==='addSpecialQuality'),name);
 }
 const mouther=get(committed,'Gibbering Mouther');
 assert.ok(!mouther.statistics.specialAttacks.includes('engulf'));
 assert.ok(mouther.statistics.specialAttacks.includes('swallow whole'));
 assert.deepEqual(mouther.errata[0].alreadyListed,['improved grab','blood drain']);
 const unknown=structuredClone(inputs.config);
 unknown.textErrata.find(t=>t.targets.includes('monster-manual.angel-solar')).targets=['monster-manual.solar'];
 assert.throws(()=>buildMonsterPilot({...inputs,config:unknown}),/Unknown text errata target/);
 const unused=structuredClone(inputs.config);
 unused.outOfScope.push({target:'monster-manual.nobody',reason:'test'});
 assert.throws(()=>buildMonsterPilot({...inputs,config:unused}),/no erratum targets/);
 const missing=structuredClone(inputs.config);
 missing.errataHeadings=missing.errataHeadings.filter(h=>h.heading!=='Mind Flayer');
 assert.throws(()=>buildMonsterPilot({...inputs,config:missing}),/Errata page 332 has 11 headings, errataHeadings lists 10/);
});

test('review fixes: advancement, special ability enumerations, armored speeds and SRD markup variants', ()=>{
 assert.deepEqual(get(committed,'Tarrasque').statistics.advancement.ranges,[{min:49,max:null,size:'Colossal'}]);
 assert.equal(get(committed,'Dire Shark').statistics.advancement.ranges.length,2);
 assert.ok(get(committed,'Balor').statistics.specialQualities.includes('immunity to electricity, fire, and poison'));
 assert.ok(committed.creatures.every(c=>[...c.statistics.specialAttacks,...c.statistics.specialQualities].every(x=>!/^and /.test(x))));
 const storm=get(committed,'Storm Giant').statistics.speed;
 assert.deepEqual([storm.condition,storm.modes.map(m=>m.mode+' '+m.feet),storm.base.map(m=>m.mode+' '+m.feet)],['in breastplate',['land 35','swim 30'],['land 50','swim 40']]);
 for(const name of ['Lantern Archon','Lemure','Kolyarut'])assert.equal(get(committed,name).status,'consistent',name);
});

// Example rulings for the tests only. Real rulings are the owner's decisions
// and are recorded in the import file only from the owner's own words.
const ruling=(over)=>({id:'test.ruling',target:'monster-manual.gorgon',reasons:['check flag (hp-average)'],decision:'printed-stands',basis:'campaign-ruling',decidedBy:'owner',decided:'2026-12-26',issue:'CRE-003',rule:'Test ruling.',...over});
const withRulings=list=>buildMonsterPilot({...inputs,config:{...inputs.config,rulings:list}});
let unruledFile;
const unruled=()=>unruledFile??=withRulings([]);

test('DM rulings: printed values stand, corrected lines are evaluated again, and the status follows', ()=>{
 // The recorded rulings: the owner's answer of 26 Dec 2026 ("Die gedruckten
 // Werte") on the review groups 1 to 4, and the recommendations carried out
 // under the owner's general rule for the printing and errata questions.
 const byOwner=inputs.config.rulings.filter(r=>r.decidedBy==='owner');
 const delegated=inputs.config.rulings.filter(r=>r.decidedBy==='owner-general-rule');
 assert.equal(byOwner.length,27);
 assert.equal(delegated.length,15);
 for(const r of byOwner){
  assert.deepEqual([r.decision,r.basis,r.decided,r.issue,r.recommendedBy],['printed-stands','campaign-ruling','2026-12-26','CRE-003',undefined],r.id);
  assert.ok(r.rule.includes('"Die gedruckten Werte"'),r.id);
  assert.ok(r.reasons.every(x=>x.startsWith('check flag (')||x.startsWith('adjustment interpretation (')),r.id);
 }
 for(const r of delegated){
  assert.deepEqual([r.basis,r.decided,r.issue,r.recommendedBy],['campaign-ruling','2026-12-26','CRE-003','claude'],r.id);
  assert.ok(r.rule.includes('not an individual owner decision'),r.id);
 }
 assert.equal(committed.summary.ruled,40);
 assert.equal(committed.summary.review,0);
 assert.deepEqual(committed.creatures.filter(c=>c.status==='review').flatMap(c=>c.reviewReasons).filter(x=>x.startsWith('check flag')),[]);
 const stands=withRulings([ruling()]);
 const gorgon=get(stands,'Gorgon');
 assert.equal(gorgon.status,'ruled');
 assert.equal(gorgon.reviewReasons,undefined);
 assert.equal(gorgon.checks.flags[0].id,'hp-average','the flag stays recorded');
 assert.deepEqual(gorgon.rulings.map(r=>[r.id,r.decision]),[['test.ruling','printed-stands']]);
 assert.equal(stands.summary.ruled,1);
 assert.equal(stands.summary.review,unruled().summary.review-1);
 assert.deepEqual(validateCreatureFile(stands),[]);
 // A correction replaces the line the statistics are read from; the cited
 // line keeps the printed text.
 const golem=get(withRulings([ruling({id:'test.golem',target:'monster-manual.iron-golem',decision:'corrected',corrections:[{line:'Base Attack/Grapple',text:'+13/+28'}],reasons:['check flag (base-attack)','check flag (grapple)','check flag (attack-1-1-bonus)']})]),'Iron Golem');
 assert.equal(golem.status,'ruled');
 assert.equal(golem.statistics.baseAttack,13);
 assert.equal(golem.lines['Base Attack/Grapple'].text,'+12/+28');
 assert.deepEqual(golem.checks.flags,[]);
 // Settling one of several reasons leaves the creature in review.
 const partial=get(withRulings([ruling({id:'test.golem',target:'monster-manual.iron-golem',reasons:['check flag (base-attack)']})]),'Iron Golem');
 assert.equal(partial.status,'review');
 assert.deepEqual(partial.reviewReasons,['check flag (attack-1-1-bonus)','check flag (grapple)']);
 // A correction that raises a new question keeps the creature in review.
 const shifted=get(withRulings([ruling({decision:'corrected',corrections:[{line:'Hit Dice',text:'8d10+30 (74 hp)'}]})]),'Gorgon');
 assert.equal(shifted.status,'review');
 assert.deepEqual(shifted.reviewReasons,['check flag (hp-bonus)']);
 assert.equal(shifted.statistics.hitDice.hp,74);
});

test('DM rulings: stale, unknown or ineffective rulings fail the build; incomplete rulings fail validation', ()=>{
 assert.throws(()=>withRulings([ruling({reasons:['check flag (save-fort)']})]),/does not occur/);
 assert.throws(()=>withRulings([ruling({target:'monster-manual.tarrasque-2'})]),/outside the pilot/);
 assert.throws(()=>withRulings([ruling({decision:'corrected',corrections:[{line:'Hit Dice',text:'8d10+40 (86 hp)'}]})]),/does not settle/);
 assert.throws(()=>withRulings([ruling({decision:'corrected',corrections:[{line:'Hit Dice',text:'8d10+40 (85 hp)'}]})]),/does not change/);
 assert.throws(()=>withRulings([ruling(),ruling({id:'test.twice'})]),/two rulings/);
 const errors=r=>validateCreatureImport({...inputs.config,rulings:[r]});
 assert.deepEqual(errors(ruling()),[]);
 assert.ok(errors(ruling({decided:'26.12.2026'})).some(e=>/decided/.test(e)));
 assert.ok(errors(ruling({decidedBy:'claude'})).some(e=>/decidedBy/.test(e)));
 assert.deepEqual(errors(ruling({decidedBy:'owner-general-rule',recommendedBy:'claude'})),[]);
 assert.ok(errors(ruling({decidedBy:'owner-general-rule'})).some(e=>/recommendedBy/.test(e)));
 assert.ok(errors(ruling({recommendedBy:'claude'})).some(e=>/recommendedBy/.test(e)));
 assert.ok(errors(ruling({corrections:[{line:'Hit Dice',text:'x'}]})).some(e=>/corrections belong/.test(e)));
 assert.ok(errors(ruling({decision:'corrected'})).some(e=>/corrections belong/.test(e)));
 assert.ok(errors(ruling({decision:'corrected',corrections:[{line:'Hit Points',text:'x'}]})).some(e=>/correction/.test(e)));
 assert.ok(errors(ruling({basis:'book-rule'})).some(e=>/basis/.test(e)));
 assert.ok(errors(ruling({target:'gorgon'})).some(e=>/target/.test(e)));
 const record={...get(unruled(),'Gorgon'),status:'ruled'};
 delete record.reviewReasons;
 assert.ok(validateCreatureRecord(record,'monster-manual').some(e=>/ruled needs rulings/.test(e)));
});

test('precedence: under rules-text a printed value kept against a check flag names its exception; an unknown rule fails', ()=>{
 const precedence={...inputs.config.precedence,rule:'rules-text'};
 assert.deepEqual(validateCreatureImport({...inputs.config,precedence}),[]);
 // The Monster Manual rulings keep printed values without an exception, which
 // its statistics-block precedence allows and the rules-text precedence does not.
 assert.throws(()=>buildMonsterPilot({...inputs,config:{...inputs.config,precedence}}),/rules-text precedence a printed-stands ruling on a check flag names its exception: cre-003\./);
 const excepted=inputs.config.rulings.map(r=>r.decision==='printed-stands'?{...r,exception:'test'}:r);
 const built=buildMonsterPilot({...inputs,config:{...inputs.config,precedence,rulings:excepted}});
 assert.equal(get(built,'Gorgon').rulings[0].exception,'test');
 assert.throws(()=>buildMonsterPilot({...inputs,config:{...inputs.config,rulings:excepted}}),/An exception belongs to the rules-text precedence/);
 assert.ok(validateCreatureImport({...inputs.config,rulings:[{...inputs.config.rulings[0],decision:'corrected',corrections:[{line:'Feats',text:'x'}],exception:'test'}]}).some(e=>/exception belongs to printed-stands rulings/.test(e)));
 assert.ok(validateCreatureImport({...inputs.config,precedence:{...precedence,rule:'text'}}).some(e=>/precedence rule/.test(e)));
 assert.throws(()=>buildMonsterPilot({...inputs,config:{...inputs.config,precedence:{...precedence,rule:'text'}}}),/Precedence rule not implemented \(CRE-002\): text/);
});

test('the creature file names its check rules; edition and format must fit', ()=>{
 assert.deepEqual(committed.checkRules,{ruleSet:'dnd-3.5',mode:'rules'});
 assert.throws(()=>buildMonsterPilot({...inputs,config:{...inputs.config,edition:'3.0'}}),/classic 3.5 stat block format belongs to a 3.5 book/);
 assert.throws(()=>buildMonsterPilot({...inputs,config:{...inputs.config,edition:'4e'}}),/Unknown edition/);
 assert.ok(validateCreatureImport({...inputs.config,edition:'4e'}).some(e=>/edition/.test(e)));
 assert.ok(validateCreatureFile({...committed,checkRules:{ruleSet:'dnd-3.5',mode:'conversion-hints'}}).some(e=>/checkRules/.test(e)));
 const hinted=structuredClone(committed);
 hinted.creatures[0].checks.hints=[];
 assert.ok(validateCreatureFile(hinted).some(e=>/conversion hints in a book checked by its own edition rules/.test(e)));
});

test('schema version 2: stat block formats, an optional typed second source', async()=>{
 const {CREATURE_FORMATS,formatLabels,validateCreatureFormats}=await import('../src/engine/creature-formats.js');
 assert.deepEqual(validateCreatureFormats(),[]);
 assert.equal(committed.schemaVersion,2);
 assert.equal(committed.format,'classic-3.5');
 assert.equal(formatLabels('classic-3.5').length,22);
 assert.equal(formatLabels('classic-3.0'),null,'a provisional format has no usable label set');
 assert.equal(CREATURE_FORMATS['statblock-3.5'].status,'provisional');
 assert.ok(validateCreatureFormats({x:{status:'verified',edition:'3.5',labels:['A'],evidence:'e'}}).some(e=>/quoted sources/.test(e)));
 assert.ok(validateCreatureFormats({x:{status:'provisional',edition:'3.0',labels:['A'],labelsObserved:['A'],evidence:'e'}}).some(e=>/only observed labels/.test(e)));
 // Building or validating a provisional format is refused.
 assert.throws(()=>buildMonsterPilot({...inputs,config:{...inputs.config,format:'classic-3.0'}}),/No stat block reader for this format/);
 assert.match(validateCreatureImport({...inputs.config,format:'statblock-3.5'})[0],/not a verified stat block format/);
 assert.ok(validateCreatureFile({...committed,format:'classic-3.0'}).some(e=>/format/.test(e)));
 // A record without a second source is valid, but consistent only with an
 // agreeing second reading of every line.
 const gorgon=get(committed,'Gorgon'),ape=structuredClone(get(committed,'Ape'));
 assert.equal(ape.status,'consistent');
 delete ape.secondSource;ape.verification.secondSource='none';
 assert.equal(ape.verification.secondReading,'agree');
 assert.deepEqual(validateCreatureRecord(ape,'monster-manual'),[]);
 delete ape.secondReading;ape.verification.secondReading='none';
 assert.ok(validateCreatureRecord(ape,'monster-manual').some(e=>/consistent without a second source/.test(e)));
 const reviewed={...structuredClone(gorgon)};delete reviewed.secondSource;reviewed.verification.secondSource='none';
 assert.deepEqual(validateCreatureRecord(reviewed,'monster-manual'),[]);
 const wrongKind=structuredClone(gorgon);wrongKind.secondSource.kind='wikipedia';
 assert.ok(validateCreatureRecord(wrongKind,'monster-manual').some(e=>/secondSource/.test(e)));
 // Lines are checked against the file's format.
 const otherLine=structuredClone(gorgon);otherLine.lines['Face/Reach']={text:'5 ft. by 5 ft./5 ft.'};
 assert.ok(validateCreatureRecord(otherLine,'monster-manual').some(e=>/unknown line Face\/Reach/.test(e)));
});

test('every printed attack damage in the pilot is structured and validated', ()=>{
 let damage=0;
 for(const c of committed.creatures)for(const k of ['attack','fullAttack'])for(const o of c.statistics[k])for(const a of o)if(a.damage!=null){damage++;assert.ok(a.damageParts,c.name+': '+a.damage);}
 assert.ok(damage>800);
 const bad=structuredClone(get(committed,'Balor'));
 bad.statistics.fullAttack[1][0].damageParts[0].components[0].bonus='7';
 assert.ok(validateCreatureRecord(bad,'monster-manual').some(e=>/dice/.test(e)));
 const join=structuredClone(get(committed,'Balor'));
 delete join.statistics.fullAttack[0][1].damageParts[0].components[1].join;
 assert.ok(validateCreatureRecord(join,'monster-manual').some(e=>/join/.test(e)));
});

test('senses and defenses in the pilot follow the errata; printing problems go to review', ()=>{
 const balor=get(committed,'Balor');
 assert.deepEqual(balor.statistics.defenses.damageReduction,[{amount:15,bypass:['cold iron','good'],combine:'and'}]);
 assert.equal(balor.statistics.defenses.spellResistance,28);
 assert.ok(balor.statistics.senses.some(s=>s.sense==='darkvision'&&s.range===60));
 // The bat swarm erratum replaces half damage with immunity to weapon damage.
 assert.ok(get(committed,'Bat Swarm').statistics.defenses.immunities.includes('weapon damage'));
 for(const [name,line] of [['Derro','spell resistance 15 vulnerability to sunlight'],['Rust Monster','Darkvision']]){
  const c=get(unruled(),name);
  assert.equal(c.status,'review');
  assert.ok(c.unparsed.includes('Special Qualities: '+line));
 }
 // Corrected by rulings: the printed line stays cited, the statistics read the correction.
 const rust=get(committed,'Rust Monster');
 assert.equal(rust.status,'ruled');
 assert.equal(rust.lines['Special Qualities'].text,'Darkvision, scent');
 assert.ok(rust.statistics.senses.some(s=>s.sense==='darkvision'&&s.range===60));
 assert.equal(get(committed,'Derro').statistics.defenses.spellResistance,15);
});

test('several books: every import file is a book; a book without a second source or errata can be built', async()=>{
 const {listCreatureBooks,importPath,outputPath:out,EXTRACTORS}=await import('../scripts/creatures/build-creatures.mjs');
 assert.deepEqual(await listCreatureBooks(),['monster-manual','monster-manual-iii']);
 assert.equal(importPath('monster-manual-iii'),'src/rules-data/creatures/monster-manual-iii-import.json');
 assert.equal(out('monster-manual-iii'),'src/rules-data/creatures/monster-manual-iii.json');
 assert.deepEqual(Object.keys(EXTRACTORS),['classic-3.5']);
 assert.equal(committed.generatedBy,'scripts/creatures/build-creatures.mjs');
 // A minimal import file: a few pages, no errata, no second source.
 const config={schemaVersion:1,kind:'creature-import',bookId:'monster-manual',edition:'3.5',format:'classic-3.5',scope:'test',creaturePages:{first:9,last:11},precedence:inputs.config.precedence,rulings:[]};
 assert.deepEqual(validateCreatureImport(config),[]);
 const data=buildMonsterPilot({book:inputs.book,compendium:null,config});
 assert.deepEqual(validateCreatureFile(data),[]);
 assert.ok(data.creatures.length>=2);
 for(const c of data.creatures){
  assert.equal(c.secondSource,undefined);
  assert.equal(c.status,'review');
  assert.ok(c.reviewReasons.includes('no second source'));
 }
 assert.equal(data.summary.noSecondSource,data.creatures.length);
 assert.equal(data.inputs.secondSource,undefined);
 // Import validation: SRD decisions need an SRD second source; errata
 // headings need errata pages and a valid heading pattern.
 assert.ok(validateCreatureImport({...config,srdComparison:{editorial:[],reviewed:[]}}).some(e=>/srdComparison belongs/.test(e)));
 assert.ok(validateCreatureImport({...config,errataHeadings:[]}).some(e=>/without errata pages/.test(e)));
 assert.ok(validateCreatureImport({...config,errataPages:{first:329,last:334},errataHeadingPattern:'(',errataHeadings:[{heading:'x',handling:'text',sources:[]}]}).some(e=>/errataHeadingPattern/.test(e)));
 assert.ok(validateCreatureImport({...config,secondSource:{kind:'srd'}}).some(e=>/secondSource/.test(e)));
 assert.throws(()=>buildMonsterPilot({book:inputs.book,compendium:null,config:{...config,secondSource:{kind:'srd',required:true}}}),/needs public\/compendium.json/);
});

test('every stat block accounts for all lines it spans; removed lines carry a reason', async()=>{
 const {extractClassicStatBlocks}=await import('../scripts/creatures/extract-classic.mjs');
 const reasons=new Set();
 for(const c of committed.creatures){
  assert.ok(c.extraction.lines>=Object.keys(c.lines).length);
  for(const r of c.extraction.removed||[])reasons.add(r.reason);
 }
 assert.ok(reasons.has('page number')&&reasons.has('running head on the next page'));
 // A caption inside a field: the caption and what follows it are listed.
 const wolf=committed.creatures.find(c=>(c.extraction.removed||[]).some(r=>r.text==='wolf'));
 assert.ok(wolf.extraction.removed.some(r=>r.reason==='after a caption inside a field'));
 assert.equal(wolf.verification.extraction,'lines-removed-after-caption');
 // The reader's own accounting: the lines a block spans are its name-free
 // type line, its field lines (including empty first parts) and its removed lines.
 for(const b of extractClassicStatBlocks(inputs.book,inputs.config.creaturePages).blocks){
  const fieldLines=b.order.reduce((n,l)=>n+Math.max(1,b.fields[l].raw.length),0);
  assert.ok(b.lines>=b.typeLine.raw.length+fieldLines,'page '+b.pdfPage);
  assert.equal(b.lines-b.typeLine.raw.length-b.removed.length>=b.order.length,true);
 }
});

test('verification facets state what each kind of evidence shows', ()=>{
 const s=committed.summary.verification;
 assert.equal(s.roundTrip.pass,committed.creatures.length);
 // The committed second reading (two OCR passes of the owner's PDF) covers every block.
 assert.deepEqual(s.secondReading,{agree:251,differs:18});
 assert.ok(committed.creatures.every(c=>c.secondReading&&!c.secondReading.notRead));
 // With the SRD as second source, a differing line is recorded, not a review reason.
 assert.ok(committed.creatures.filter(c=>c.secondReading.differs).every(c=>c.status!=='review'));
 assert.equal(s.parse.unparsed||0,committed.creatures.filter(c=>c.unparsed).length);
 assert.equal(unruled().summary.verification.parse.unparsed,9);
 const gorgon=get(committed,'Gorgon');
 assert.deepEqual(gorgon.verification,{extraction:'complete',parse:'complete',roundTrip:'pass',checks:'flag',secondSource:'match',secondReading:'agree',pageReview:'none',rulings:'all'});
 assert.equal(get(unruled(),'Gorgon').verification.rulings,'none');
 assert.equal(get(committed,'Rat Swarm').verification.rulings,'all');
 assert.equal(get(withRulings(inputs.config.rulings.filter(r=>r.decidedBy==='owner')),'Rat Swarm').verification.rulings,'some');
 const wrong=structuredClone(gorgon);wrong.verification.checks='pass';
 assert.ok(validateCreatureRecord(wrong,'monster-manual').some(e=>/verification facet checks/.test(e)));
 const missing=structuredClone(gorgon);delete missing.verification.pageReview;
 assert.ok(validateCreatureRecord(missing,'monster-manual').some(e=>/verification facets/.test(e)));
 const ruled=get(withRulings([ruling()]),'Gorgon');
 assert.equal(ruled.verification.rulings,'all');
});

test('page reviews: the facet follows the record; a finding is a review reason a ruling can settle', ()=>{
 assert.deepEqual(inputs.config.pageReviews,[],'no page review is recorded without the reviewer');
 const review=over=>({id:'test.page-review',reviewedBy:'owner',reviewed:'2026-12-27',method:'Each stat block line compared with the printed page.',creatures:['monster-manual.gorgon','monster-manual.ankheg'],...over});
 const build=(reviews,rulings=[])=>buildMonsterPilot({...inputs,config:{...inputs.config,pageReviews:reviews,rulings}});
 assert.deepEqual(validateCreatureImport({...inputs.config,pageReviews:[review()]}),[]);
 const clean=build([review()]);
 assert.deepEqual(validateCreatureFile(clean),[]);
 const ankheg=get(clean,'Ankheg');
 assert.equal(ankheg.verification.pageReview,'reviewed');
 assert.equal(ankheg.status,'consistent');
 assert.deepEqual(ankheg.pageReviews,[{id:'test.page-review',reviewedBy:'owner',reviewed:'2026-12-27',method:'Each stat block line compared with the printed page.'}]);
 assert.equal(get(clean,'Gorgon').verification.pageReview,'reviewed');
 assert.equal(clean.summary.verification.pageReview.reviewed,2);
 // A finding: the creature goes to review until a ruling settles it.
 const finding={target:'monster-manual.ankheg',line:'Hit Dice',note:'Test finding.'};
 const found=get(build([review({findings:[finding]})]),'Ankheg');
 assert.equal(found.verification.pageReview,'findings');
 assert.deepEqual(found.reviewReasons,['page review finding (Hit Dice)']);
 assert.deepEqual(found.pageReviews[0].findings,[{line:'Hit Dice',note:'Test finding.'}]);
 const settled=get(build([review({findings:[finding]})],[ruling({id:'test.finding',target:'monster-manual.ankheg',reasons:['page review finding (Hit Dice)']})]),'Ankheg');
 assert.equal(settled.status,'ruled');
 // Validation: reviewer, date, creatures, findings on listed creatures only; record facet must fit.
 assert.ok(validateCreatureImport({...inputs.config,pageReviews:[review({reviewedBy:'claude'})]}).some(e=>/reviewedBy/.test(e)));
 assert.ok(validateCreatureImport({...inputs.config,pageReviews:[review({reviewed:'27.12.2026'})]}).some(e=>/reviewed/.test(e)));
 assert.ok(validateCreatureImport({...inputs.config,pageReviews:[review({creatures:[]})]}).some(e=>/creatures/.test(e)));
 assert.ok(validateCreatureImport({...inputs.config,pageReviews:[review({findings:[{...finding,target:'monster-manual.owlbear'}]})]}).some(e=>/finding/.test(e)));
 assert.ok(validateCreatureImport({...inputs.config,pageReviews:[review({findings:[{...finding,line:'Hitpoints'}]})]}).some(e=>/finding/.test(e)));
 assert.throws(()=>build([review({creatures:['monster-manual.no-such-creature']})]),/not in the book file/);
 const wrong=structuredClone(ankheg);wrong.verification.pageReview='none';
 assert.ok(validateCreatureRecord(wrong,'monster-manual').some(e=>/facet pageReview/.test(e)));
});
