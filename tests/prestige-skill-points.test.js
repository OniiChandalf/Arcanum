import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as R from '../src/rules.js';
import srdClasses from '../src/srd-classes.json' with {type:'json'};

// DATA-003. Expected values are written out from the DMG prestige class entries
// (pp. 176-196, "Skill Points at Each Level: N + Int modifier") and the Revised
// 3.5 SRD. They are not derived from the catalog under test.
const DMG_PRESTIGE_SKILL_POINTS={
 'arcane-archer':[4,176],'arcane-trickster':[4,177],'archmage':[2,178],'assassin':[4,180],
 'blackguard':[2,181],'dragon-disciple':[2,184],'duelist':[4,185],'dwarven-defender':[2,186],
 'eldritch-knight':[2,188],'hierophant':[2,188],'horizon-walker':[4,189],'loremaster':[4,191],
 'mystic-theurge':[2,192],'shadowdancer':[6,195],'thaumaturgist':[2,196],
};
const character=(classes,int=10,raceId='elf')=>({...R.defaultCharacter(),name:'Prestige skill fixture',raceId,baseAbilities:{str:10,dex:10,con:10,int,wis:10,cha:10},levels:classes.map(classId=>({classId,hpRoll:4,intAtLevel:int,skills:{}}))});
const repeat=(id,n)=>Array(n).fill(id);
const skillPointsIn=text=>Number(/Skill\s+Points\s+at\s+Each\s+(?:Additional\s+)?Level\s*:\s*(\d+)\s*\+/i.exec(text)?.[1]);

test('every DMG prestige class in the SRD catalog has the source skill points per level',()=>{
 for(const [id,[points]] of Object.entries(DMG_PRESTIGE_SKILL_POINTS)){
  assert.equal(srdClasses[id]?.skillPoints,points,id);
  assert.equal(R.getClass(id).skillPoints,points,`${id} as resolved at runtime`);
 }
});

test('catalog skill points match the stored SRD text for every SRD class, base and prestige',()=>{
 const compendium=new Map(JSON.parse(readFileSync(new URL('../public/compendium.json',import.meta.url))).map(e=>[e.id,e]));
 for(const [id,cls] of Object.entries(srdClasses)){
  const entry=compendium.get(cls.referenceId);
  assert.ok(entry,`${id}: SRD reference ${cls.referenceId} exists`);
  assert.equal(cls.skillPoints,skillPointsIn(entry.text),`${id}: catalog matches SRD text`);
 }
});

test('catalog skill points match the stored DMG page text for each prestige class',()=>{
 const pages=JSON.parse(readFileSync(new URL('../public/books/dungeon-master-s-guide.json',import.meta.url))).pages;
 for(const [id,[points,page]] of Object.entries(DMG_PRESTIGE_SKILL_POINTS)){
  const text=pages.filter(p=>p.printedPage===page).map(p=>p.text).join('\n');
  const found=[...text.matchAll(/Skill\s+Points\s+at\s+Each\s+Level\s*:\s*(\d+)\s*\+/gi)].map(m=>Number(m[1]));
  assert.ok(found.includes(points),`${id}: DMG p. ${page} states ${points} + Int (found ${found.join(', ')})`);
 }
});

test('prestige levels earn their own allowance, not the former two-point default',()=>{
 // Elf, Int 12 (+1): fighter 6 / duelist 1, rogue 5 / shadowdancer 1, ranger 5 / horizon walker 1.
 assert.equal(R.skillSummary(character([...repeat('fighter',6),'duelist'],12)).levels[6].earned,5);
 assert.equal(R.skillSummary(character([...repeat('rogue',5),'shadowdancer'],12)).levels[5].earned,7);
 assert.equal(R.skillSummary(character([...repeat('ranger',5),'horizon-walker'],12)).levels[5].earned,5);
 // Human adds one point per level after the first (PHB p. 13); Int 8 (-1) applies before it.
 assert.equal(R.skillSummary(character([...repeat('rogue',7),'assassin'],8,'human')).levels[7].earned,4);
 // Unchanged two-point classes stay at 2 + Int; the class allowance is at least 1 (PHB p. 62).
 assert.equal(R.skillSummary(character([...repeat('wizard',7),'archmage'],12)).levels[7].earned,3);
 assert.equal(R.skillSummary(character([...repeat('wizard',7),'thaumaturgist'],3)).levels[7].earned,1);
});

test('saved characters keep their ranks; the corrected allowance only adds unspent points',()=>{
 const c=character([...repeat('fighter',6),'duelist'],10);
 c.levels[6].skills={tumble:2};
 const loaded=R.validateImport(JSON.parse(JSON.stringify(c)));
 assert.deepEqual(loaded.levels,c.levels);
 const level=R.skillSummary(loaded).levels[6];
 assert.deepEqual([level.earned,level.spent,level.remaining],[4,2,2]);
 assert.ok(!level.issues.some(i=>i.code==='budget'),'no over-budget issue');
 // A later level-up is not blocked by the old level's newly unspent points.
 loaded.levels.push({classId:'duelist',hpRoll:5,intAtLevel:10,skills:{tumble:1,perform:3}});
 assert.deepEqual(R.skillAdvancementProblems(loaded,[],{fromLevel:7,requireSpent:true}),[]);
 assert.deepEqual(R.derive(loaded).skills.tumble.ranks,3);
});

test('a DM history confirmation recorded under the old budget is kept but reported as stale',()=>{
 const c=character([...repeat('fighter',6),'duelist'],10);
 c.levels.forEach((l,i)=>{l.skills=i===0?{climb:4,jump:4}:i<6?{climb:1,jump:1}:{tumble:2};});
 const confirmed=R.confirmDMSkillHistory(c,{by:'DM',note:'Reviewed before the DATA-003 fix.'});
 // Rebuild the basis exactly as it was recorded while the duelist level earned 2.
 const basis=JSON.parse(confirmed.skillHistoryReview.dmConfirmation.basis);
 assert.equal(basis.budgets[6][0],4);basis.budgets[6][0]=2;
 confirmed.skillHistoryReview.dmConfirmation.basis=JSON.stringify(basis);
 const loaded=R.validateImport(JSON.parse(JSON.stringify(confirmed)));
 assert.deepEqual(loaded.skillHistoryReview,confirmed.skillHistoryReview,'stored confirmation is not removed');
 const r=R.skillHistoryReport(loaded);
 assert.equal(r.staleConfirmation,true);assert.equal(r.confirmation,null);
 assert.ok(r.issues.some(i=>i.level===7&&i.code==='unspent'));
});
