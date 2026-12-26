import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildMonsterPilot,loadPilotInputs,serializePilot,OUTPUT} from '../scripts/creatures/build-monster-pilot.mjs';
import {validateCreatureFile,validateCreatureImport,validateCreatureRecord,lineOnPages} from '../src/engine/creatures.js';

const inputs=await loadPilotInputs();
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
 assert.equal(committed.summary.srdDiffers,0);
});

test('every creature cites fingerprinted pages and has a second source', ()=>{
 for(const c of committed.creatures){
  assert.match(c.source.extractedPageSha256,/^[0-9a-f]{64}$/);
  assert.ok(c.srd.entryId);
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
 assert.equal(get(committed,'Ghaele').srd.agreement,'explained');
 assert.equal(get(committed,'Dust Mephit').lines['Level Adjustment'].text,'+3 (cohort)');
});

test('SRD differences: editorial rules, reviewed corrections and the statistics they feed', ()=>{
 const balor=get(committed,'Balor');
 assert.ok(balor.srd.differences.every(d=>d.classification?.kind==='srd-editorial'));
 assert.ok(balor.statistics.subtypes.includes('Tanar’ri'));
 const seaHag=get(committed,'Sea Hag');
 assert.equal(seaHag.lines['Size and Type'].text,'Medium Monstrous Humanoid (A uatic)');
 assert.deepEqual(seaHag.statistics.subtypes,['Aquatic']);
 const xill=get(committed,'Xill');
 assert.equal(xill.srd.differences[0].classification.kind,'printing');
 assert.ok(xill.checks.pass.includes('initiative'));
 assert.ok(xill.statistics.feats.some(f=>f.name==='Multiweapon Fighting'));
});

test('an unexplained SRD difference sends the creature to review; stale or wrong entries fail the build', ()=>{
 const config=structuredClone(inputs.config);
 config.srdComparison.reviewed=config.srdComparison.reviewed.filter(r=>r.target!=='monster-manual.grimlock');
 const grimlock=get(buildMonsterPilot({...inputs,config}),'Grimlock');
 assert.equal(grimlock.status,'review');
 assert.deepEqual(grimlock.reviewReasons,['SRD difference (Organization)']);
 assert.equal(grimlock.srd.agreement,'differs');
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
 assert.ok(get(committed,'Bat Swarm').reviewReasons.includes('errata interpretation'));
 assert.ok(committed.excluded.some(e=>e.name==='monster-manual.gelatinous-cube'&&/errata target out of scope/.test(e.reason)));
});

test('checks flag printed inconsistencies without changing values; adjustments cite the description', ()=>{
 const golem=get(committed,'Iron Golem');
 assert.equal(golem.status,'review');
 assert.ok(golem.reviewReasons.includes('check flag (base-attack)'));
 assert.equal(golem.statistics.baseAttack,12);
 const nightwing=get(committed,'Nightwing');
 assert.ok(nightwing.checks.adjusted.some(a=>a.adjustment==='nightshade-desecrating-aura'&&a.check==='save-will'));
 // The grapple bonus carries the aura's +2 as an interpretation for the DM.
 assert.deepEqual(nightwing.reviewReasons,['adjustment interpretation (nightshade-desecrating-aura-grapple)']);
 assert.ok(nightwing.checks.pass.includes('grapple'));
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
