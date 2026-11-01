import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/rules.js';
const character=(classes=['fighter'])=>({...R.defaultCharacter(),name:'Legacy fixture',baseAbilities:{str:10,dex:10,con:10,int:10,wis:10,cha:10},levels:classes.map(classId=>({classId,hpRoll:4,intAtLevel:10,skills:{}}))});
const complete=(classes=['fighter'])=>R.distributeSkillPoints(character(classes));
const view=c=>R.skillHistoryReport(c);
const buy=(c,levelIndex,skillId)=>R.validateSkillRankPurchase(c,{levelIndex,skillId});
test('complete legacy records verify chronological entries without changing original characters',()=>{
 const c=complete(),before=structuredClone(c),r=view(c);assert.equal(r.status,'verified');assert.deepEqual(r.verifiedLevels,[1]);assert.deepEqual(r.totals,R.ranksOf(c));assert.match(r.scope,/does not authenticate/);assert.deepEqual(c,before);
});
test('missing allocations are missing information, never invented empty purchases',()=>{
 const c=character();delete c.levels[0].skills;const before=JSON.stringify(c),r=view(c);assert.equal(r.status,'missing');assert.equal(r.levels[0].hasLedger,false);assert.equal(buy(c,0,'climb').valid,false);assert.equal(JSON.stringify(c),before);assert.equal(c.levels[0].skills,undefined);
});
test('one known level and one undocumented permanent Intelligence snapshot are partially verified',()=>{
 const c=complete(['fighter','wizard']);delete c.levels[1].intAtLevel;const r=view(c);assert.equal(r.status,'partial');assert.deepEqual(r.verifiedLevels,[1]);assert.equal(r.levels[1].recordedIntelligence,false);assert.equal(buy(c,1,'spellcraft').valid,false);
});
test('missing Intelligence does not turn an estimated over-budget warning into a confirmed rules conflict',()=>{
 const c=complete(['wizard']);c.levels[0].skills={concentration:4,craft:4,'decipher-script':4,spellcraft:4};delete c.levels[0].intAtLevel;const r=view(c);assert.equal(r.status,'missing');assert.ok(r.issues.some(i=>i.code==='budget'&&i.message.includes('Unresolved historical check')));assert.equal(r.conflicts.length,0);c.levels[0].intAtLevel=12;assert.equal(view(c).status,'verified');
});
test('legal present totals cannot hide an illegal historical multiclass purchase',()=>{
 const c=character(['fighter','rogue']);c.levels[0].skills.hide=3;assert.ok(R.ranksOf(c).hide<=R.maxRank(c,'hide'));const r=view(c);assert.equal(r.status,'conflicting');assert.ok(r.conflicts.some(i=>i.level===1&&i.code==='rank-cap'));assert.equal(c.levels[0].skills.hide,3);
});
test('complete multiclass histories retain separate prices and caps through every level',()=>{
 const c=complete(['fighter','wizard','rogue']),r=view(c);assert.equal(r.status,'verified');assert.deepEqual(r.levels.map(l=>l.earned),[12,3,9]);assert.equal(R.skillCost(c,'wizard','climb'),2);assert.equal(R.maxRankAtLevel(c,'climb',1),5);assert.deepEqual(R.ranksOf(c),r.totals);
});
test('recorded ranks with explicitly unknown acquisition timing remain visible and unverified',()=>{
 const c=complete(['fighter','rogue']),base=R.derive(c);c.skillHistoryReview={version:1,unverifiedLevels:[1,2]};const r=view(c);assert.equal(r.status,'missing');assert.equal(r.verifiedLevels.length,0);assert.ok(r.issues.some(i=>i.code==='timing-history'));assert.deepEqual(R.derive(c),base);assert.equal(buy(c,0,'jump').valid,false);
});
test('unspent historical points mean partial records, not fully verified history or lost ranks',()=>{
 const c=character();c.levels[0].skills.climb=1;const r=view(c);assert.equal(r.status,'partial');assert.ok(r.issues.some(i=>i.code==='unspent'));assert.equal(R.derive(c).skills.climb.total,1);assert.equal(c.levels[0].skills.climb,1);
});
test('noninteger historical purchase costs are conflicts and remain unmodified',()=>{
 const c=character();c.levels[0].skills.climb=.5;const before=structuredClone(c);assert.equal(view(c).status,'conflicting');assert.deepEqual(c,before);assert.equal(R.derive(c).skills.climb.total,0);
});
test('DM-confirmed declaration remains distinct from unknown rules history and grants no purchase exception',()=>{
 const c=character();delete c.levels[0].intAtLevel;const before=structuredClone(c),confirmed=R.confirmDMSkillHistory(c,{by:'Campaign DM (supplied record)',note:'I accept the current recorded totals; original Intelligence is unavailable.'}),r=view(confirmed);assert.equal(r.status,'dm-confirmed');assert.equal(r.ruleStatus,'missing');assert.equal(r.requiresInput,true);assert.equal(buy(confirmed,0,'climb').valid,false);assert.deepEqual(c,before);assert.deepEqual(confirmed.levels,c.levels);assert.deepEqual(R.derive(confirmed),R.derive(c));
});
test('DM acceptance of a historical exception never removes conflicts or enables illegal new purchases',()=>{
 const c=character();c.levels[0].skills.climb=5;const confirmed=R.confirmDMSkillHistory(c,{by:'DM',note:'Recorded campaign exception, not a rules change.'}),r=view(confirmed);assert.equal(r.status,'dm-confirmed');assert.equal(r.ruleStatus,'conflicting');assert.ok(r.conflicts.length);assert.equal(buy(confirmed,0,'climb').valid,false);
});
test('confirmation becomes stale when purchases, snapshots or class history change',()=>{
 const confirmed=R.confirmDMSkillHistory(complete(['fighter','wizard']),{by:'DM',note:'Reviewed supplied level records.'});for(const mutate of [c=>c.levels[0].skills.climb--,c=>c.levels[0].intAtLevel=12,c=>c.levels[1].classId='rogue']){const c=structuredClone(confirmed);mutate(c);assert.equal(view(c).staleConfirmation,true);assert.notEqual(view(c).status,'dm-confirmed');}assert.equal(view(confirmed).status,'dm-confirmed');
});
test('cosmetic changes and temporary ability effects do not silently change confirmed rank history',()=>{
 const c=R.confirmDMSkillHistory(complete(),{by:'DM',note:'Reviewed supplied records.'});c.name='Renamed';c.notes='More notes';c.effects=[{name:'Temporary INT',bonuses:[{stat:'int',type:'enhancement',value:4}]}];assert.equal(view(c).status,'dm-confirmed');
});
test('malformed confirmation metadata is reported without breaking character calculations or imports',()=>{
 const c=complete();c.skillHistoryReview={version:1,unverifiedLevels:['1'],dmConfirmation:{by:9,note:null,basis:false}};const r=view(c);assert.equal(r.status,'conflicting');assert.ok(r.metadataErrors.length);assert.equal(r.confirmation,null);assert.doesNotThrow(()=>R.derive(c));const loaded=R.validateImport(JSON.parse(JSON.stringify(c)));assert.deepEqual(loaded.skillHistoryReview,c.skillHistoryReview);
});
test('explicit metadata uses existing levels only and never guesses a class or acquisition time',()=>{
 const c=complete();c.skillHistoryReview={version:1,unverifiedLevels:[2]};assert.ok(view(c).metadataErrors.length);assert.deepEqual(view(c).totals,R.ranksOf(c));assert.throws(()=>R.confirmDMSkillHistory(c,{by:'DM',note:'Invalid level should be reviewed.'}),/invalid existing history metadata/);
});
test('confirmation and review metadata survive JSON import while existing skills, tasks and defenses remain compatible',()=>{
 const original=complete(['fighter','wizard']),c=R.confirmDMSkillHistory(original,{by:'DM',note:'Reviewed all recorded steps.'}),loaded=R.validateImport(JSON.parse(JSON.stringify(c)));assert.equal(view(loaded).status,'dm-confirmed');assert.deepEqual(loaded.levels,c.levels);assert.deepEqual(R.derive(loaded),R.derive(original));assert.equal(loaded.skillHistoryReview.dmConfirmation.basis,c.skillHistoryReview.dmConfirmation.basis);
});
test('known manual Intelligence correction can resolve a review without changing rank totals',()=>{
 const c=complete();delete c.levels[0].intAtLevel;const ranks=R.ranksOf(c);assert.equal(view(c).status,'missing');const corrected={...c,levels:c.levels.map(l=>({...l,intAtLevel:10}))};assert.equal(view(corrected).status,'verified');assert.deepEqual(R.ranksOf(corrected),ranks);assert.equal(c.levels[0].intAtLevel,undefined);
});
test('a character with incomplete old history can still allocate and validate a known new level',()=>{
 const c=complete();delete c.levels[0].intAtLevel;c.levels.push({classId:'wizard',hpRoll:3,intAtLevel:10,skills:{}});assert.equal(buy(c,1,'spellcraft').valid,true);const next=R.distributeSkillPoints(c,1);assert.deepEqual(R.skillAdvancementProblems(next,[],{fromLevel:1,requireSpent:true}),[]);assert.equal(next.levels[0].intAtLevel,undefined);assert.equal(view(next).ruleStatus,'partial');
});
test('new advancement invalidates whole-history confirmation instead of extending it automatically',()=>{
 const c=R.confirmDMSkillHistory(complete(),{by:'DM',note:'Reviewed first level only.'});c.levels.push({classId:'wizard',hpRoll:3,intAtLevel:10,skills:{}});assert.equal(view(c).staleConfirmation,true);assert.equal(view(c).confirmation,null);
});
test('a missing ledger and a recorded empty ledger are different confirmation evidence',()=>{
 const c=character();delete c.levels[0].skills;const confirmed=R.confirmDMSkillHistory(c,{by:'DM',note:'History is missing.'});confirmed.levels[0].skills={};assert.equal(view(confirmed).staleConfirmation,true);
});

test('missing prior ledgers prevent unprovable new rank additions without erasing known totals',()=>{
 const c=character(['fighter','wizard']);delete c.levels[0].skills;c.levels[1].skills.spellcraft=1;const before=structuredClone(c),p=buy(c,1,'spellcraft');assert.equal(p.valid,false);assert.match(p.reason,/complete rank totals and caps cannot be proven/);assert.equal(R.derive(c).skills.spellcraft.total,1);assert.deepEqual(c,before);
});
test('a recorded DM declaration cannot waive missing ledgers when validating future purchases',()=>{
 const c=character(['fighter','wizard']);delete c.levels[0].skills;const confirmed=R.confirmDMSkillHistory(c,{by:'DM',note:'Current character may be played, but original allocations remain missing.'});assert.equal(view(confirmed).status,'dm-confirmed');assert.equal(buy(confirmed,1,'spellcraft').valid,false);assert.deepEqual(R.derive(confirmed),R.derive(c));
});
