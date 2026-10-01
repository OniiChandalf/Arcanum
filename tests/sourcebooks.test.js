import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as R from '../src/rules.js';
import manifest from '../src/book-manifest.json' with {type:'json'};
import classes from '../src/book-classes.json' with {type:'json'};

const entries=[...JSON.parse(fs.readFileSync(new URL('../public/compendium.json',import.meta.url))),...JSON.parse(fs.readFileSync(new URL('../public/book-options.json',import.meta.url)))];
function character(ids,extra={}){return {...R.defaultCharacter(),name:'Source test',levels:ids.map((classId,i)=>({classId,hpRoll:i?4:R.getClass(classId).hitDie,intAtLevel:16,skills:{}})),baseAbilities:{str:10,dex:14,con:14,int:16,wis:14,cha:18},...extra};}
const feat=name=>({id:R.slug(name),name,bonusFrom:'general'});
const item=id=>({...R.equipCatalog.find(e=>e.id===id),equipped:true,quantity:1,instanceId:R.uid()});

test('all 35 attachments are represented by 34 sources with valid page references',()=>{
 assert.equal(manifest.length,34);assert.equal(manifest.reduce((n,b)=>n+b.pdfPages,0),7144);
 const books=new Map(manifest.map(b=>[b.id,b]));
 assert.equal(new Set(entries.map(e=>e.id)).size,entries.length);
 for(const e of entries.filter(e=>e.bookId)){
  assert.ok(books.has(e.bookId),e.id);assert.ok(e.pdfPage>=1&&e.pdfPage<=books.get(e.bookId).pdfPages,e.id);
 }
 for(const b of manifest)assert.ok(fs.existsSync(new URL('../public/books/'+b.id+'.json',import.meta.url)),b.id);
});
test('mechanical source classes have complete, consecutive progressions and clean names',()=>{
 for(const [id,c] of Object.entries(classes)){
  assert.ok([4,6,8,10,12].includes(c.hitDie),id);assert.ok(c.skillPoints>=1&&c.skillPoints<=12,id);
  assert.doesNotMatch(c.name,/Hit Die|\x08/i,id);
  assert.deepEqual(c.rows.map(r=>r.level),Array.from({length:c.rows.length},(_,i)=>i+1),id);
 }
});
test('Warlock and Dragonfire Adept use invocation progression rather than spell slots',()=>{
 const w=character(Array(20).fill('warlock'));const a=character(Array(18).fill('dragonfire-adept'));
 assert.equal(R.invokerStats(w).known,12);assert.equal(R.invokerStats(w).damage,'9d6');assert.equal(R.invokerStats(w).grade,'Dark');
 assert.equal(R.invokerStats(a,'dragonfire-adept').known,8);assert.equal(R.invokerStats(a,'dragonfire-adept').damage,'8d6');
 assert.equal(R.invokerStats(a,'dragonfire-adept').breathDC,21);assert.deepEqual(R.spellSlots(w,'warlock'),[]);
 assert.equal(R.derive(a).ac,17);assert.equal(R.derive(a).touch,12);assert.equal(R.derive(a).flat,15);
 const attack=R.invokerStats(w).attack;w.effects=[{active:true,bonuses:[{stat:'attacks',type:'morale',value:1}]}];assert.equal(R.invokerStats(w).attack,attack+1);
});
test('Beguiler, Duskblade, and Favored Soul use their source spell tables and abilities',()=>{
 const b=character(['beguiler']);assert.deepEqual(R.spellSlots(b,'beguiler').slice(0,2).map(s=>s.max),[5,4]);
 const d=character(['duskblade']);assert.equal(R.derive(d).bab,1);assert.deepEqual(R.spellSlots(d,'duskblade').slice(0,2).map(s=>s.max),[3,3]);
 const f=character(['favored-soul']);assert.equal(R.spellSlots(f,'favored-soul')[1].max,4);assert.equal(R.spellSlots(f,'favored-soul')[1].dc,13);
});
test('whole-list casters receive available spells once and preserve known older revisions',()=>{
 const c=character(['beguiler']);let additions=R.classListAdditions(c,entries,'beguiler');
 assert.ok(additions.length>10);assert.ok(additions.every(s=>s.level<=1));
 c.spells.push(...additions);assert.deepEqual(R.classListAdditions(c,entries,'beguiler'),[]);
 assert.equal(R.spellLevel({name:'Fireball',meta:{levels:{wizard:3}}},'artificer'),undefined);
 assert.equal(R.spellLevel({name:'Light',meta:{}},'artificer'),1);
 assert.equal(R.spellLevel({name:'Bull’s Strength',meta:{}},'artificer'),2);
 const celerity=entries.find(e=>e.name==='Celerity'&&e.bookId==='player-s-handbook-ii');assert.ok(celerity);assert.equal(R.spellLevel(celerity,'wizard'),4);
 assert.ok(entries.some(e=>e.name==='Rouse'&&e.kind==='spell'&&R.spellLevel(e,'beguiler')===1));
});
test('Spell Compendium revisions are preferred only while their source is enabled',()=>{
 const opts=[{id:'old',name:'Example',kind:'spell',edition:'3.5',bookId:'complete-arcane'},{id:'srd',name:'Example',kind:'spell',source:'Revised 3.5 SRD'},{id:'new',name:'Example',kind:'spell',edition:'3.5',bookId:'spell-compendium'}];
 assert.equal(R.preferredOptions(opts,'spell')[0].id,'new');assert.equal(R.preferredOptions(opts,'spell',['complete-arcane'])[0].id,'old');
 assert.equal(R.preferredOptions(opts,'spell',[])[0].id,'srd');
});
test('Incantatrix advances casting while Ultimate Magus distinguishes its two progressions',()=>{
 const c=character([...Array(5).fill('wizard'),'incantatrix']);c.levels.at(-1).advance=['wizard'];
 assert.equal(R.derive(c).casterLevels.wizard,6);assert.equal(R.derive(c).bab,2);assert.equal(R.derive(c).level,6);
 const m=character(['wizard','wizard','wizard','sorcerer']);
 assert.deepEqual(R.advancementChoices(m,'ultimate-magus',R.classRow('ultimate-magus',1)),['sorcerer']);
 const row=R.classRow('ultimate-magus',2);assert.equal(row.dualAdvance,true);
 assert.deepEqual(R.advancementChoices(m,'ultimate-magus',row,0),['wizard']);assert.deepEqual(R.advancementChoices(m,'ultimate-magus',row,1),['sorcerer']);
});
test('theurges advance the appropriate spellcasting, invocation, and psionic classes',()=>{
 const c=character(['cleric','wizard','warlock','psion']);
 assert.deepEqual(R.advancementChoices(c,'eldritch-disciple',R.classRow('eldritch-disciple',2),0),['cleric']);
 assert.deepEqual(R.advancementChoices(c,'eldritch-disciple',R.classRow('eldritch-disciple',2),1),['warlock']);
 const row=R.classRow('cerebremancer',1);assert.deepEqual(R.advancementChoices(c,'cerebremancer',row,0),['wizard']);assert.deepEqual(R.advancementChoices(c,'cerebremancer',row,1),['psion']);
});
test('psionic multiclass pools share points, count racial points, and ignore temporary ability effects',()=>{
 const c=character(['psion','psychic-warrior'],{raceId:'kalashtar'});const pool=R.powerPointPool(c);
 assert.equal(pool.calculated,6);assert.equal(R.psionicStats(c,'psion').known,3);
 c.effects=[{active:true,bonuses:[{stat:'int',type:'enhancement',value:4}]}];assert.equal(R.powerPointPool(c).calculated,6);
 c.powerPointsUsed=3;assert.equal(R.powerPointPool(c).remaining,3);c.powerPointMax=12;assert.equal(R.powerPointPool(c).remaining,9);
});
test('Complete Psionic class columns preserve known-power and maximum-level limits',()=>{
 const d=character(Array(20).fill('divine-mind'));assert.equal(R.psionicStats(d,'divine-mind').known,9);assert.equal(R.psionicStats(d,'divine-mind').maxLevel,6);
 const low=character(Array(4).fill('divine-mind'));assert.equal(R.psionicStats(low,'divine-mind').maxLevel,0);assert.equal(R.psionicStats(low,'divine-mind').known,0);
 const l=character(Array(20).fill('lurk'));assert.equal(R.psionicStats(l,'lurk').base,127);assert.equal(R.psionicStats(l,'lurk').known,20);assert.equal(R.psionicStats(l,'lurk').maxLevel,6);
 const a=character(Array(20).fill('ardent'));assert.equal(R.psionicStats(a,'ardent').base,343);assert.equal(R.psionicStats(a,'ardent').known,21);
});
test('Practiced Manifester raises manifester level within HD without adding class power points',()=>{
 const c=character(['psion',...Array(4).fill('fighter')]);const base=R.psionicStats(c,'psion');
 c.feats=[{...feat('Practiced Manifester'),choice:'psion'}];const after=R.psionicStats(c,'psion');assert.equal(after.manifesterLevel,5);assert.equal(after.total,base.total);assert.equal(after.maxLevel,1);
 c.feats=[feat('Psionic Talent'),feat('Psionic Talent'),feat('Psionic Talent')];assert.equal(R.powerPointPool(c).max,base.total+9);
});
test('Warforged body feats, immunities, and Goliath level adjustment affect the sheet',()=>{
 const c=character(['fighter'],{raceId:'warforged',conditions:['fatigued','exhausted','sickened','nauseated']});
 assert.equal(R.derive(c).abilities.str,10);assert.equal(R.derive(c).attackPenalty,0);assert.equal(R.derive(c).ac,14);assert.equal(R.derive(c).asf,5);
 c.feats=[feat('Adamantine Body')];assert.equal(R.derive(c).ac,19);assert.equal(R.derive(c).asf,35);assert.equal(R.derive(c).acp,-5);
 const g=character(['fighter'],{raceId:'goliath'});assert.equal(R.derive(g).ecl,2);assert.equal(R.derive(g).size,0);assert.equal(R.derive(g).abilities.str,14);
 assert.ok(!R.RACES.some(r=>['doppelganger','skulk','feral-gargun','racial-traits-at-1st-level'].includes(r.id)));
});
test('Able Learner changes cross-class costs but not caps; skill tricks cost two points',()=>{
 const c=character(['fighter']);c.levels[0].skills.spellcraft=2;c.feats=[feat('Able Learner')];assert.equal(R.skillSpent(c,0),2);assert.equal(R.maxRank(c,'spellcraft'),2);
 c.skillTricks=[{id:'trick',name:'Trick',levelBought:0}];assert.equal(R.skillSpent(c,0),4);
});
test('Swashbuckler finesse, insightful strike, grace, and Improved Toughness use conditional mechanics',()=>{
 const c=character(Array(3).fill('swashbuckler'));const rapier=item('gear-rapier');
 assert.equal(R.hasFeat(c,'Weapon Finesse'),true);assert.equal(R.weaponStats(c,rapier).attack,5);assert.equal(R.weaponStats(c,rapier).damage,'1d6+3');
 c.precisionSuppressed=true;assert.equal(R.weaponStats(c,rapier).damage,'1d6');
 const hp=R.derive(c).hpMax;c.feats=[feat('Improved Toughness')];assert.equal(R.derive(c).hpMax,hp+3);
});
test('equipped magic item bonuses obey typed stacking and remove when unequipped',()=>{
 const c=character(['fighter'],{inventory:[{...item('gear-backpack-empty'),bonuses:[{stat:'dex',type:'enhancement',value:2},{stat:'saves',type:'resistance',value:2}]}],effects:[{active:true,bonuses:[{stat:'dex',type:'enhancement',value:4}]}]});
 assert.equal(R.derive(c).abilities.dex,18);assert.equal(R.derive(c).saves.fort,6);c.inventory[0].equipped=false;assert.equal(R.derive(c).saves.fort,4);
 const healing=entries.find(e=>e.name==='Healing Belt'&&e.bookId==='magic-item-compendium');assert.equal(healing.itemData.chargesMax,3);assert.equal(healing.itemData.healingDice[3],'4d8');
});
test('epic bonuses begin after character level 20 without extra BAB iteratives',()=>{
 const c=character(Array(24).fill('fighter'));const d=R.derive(c);assert.equal(d.bab,20);assert.equal(d.epicAttack,2);assert.equal(d.epicSave,2);
 assert.equal(R.weaponStats(c,item('gear-greatsword')).iterative.length,4);assert.equal(d.saves.fort,16);
});
test('sourcebook character exports retain power, trick, and advancement data and reject broken arrays',()=>{
 const c=character(['psion']);c.powers=[{id:'power',classId:'psion',level:1}];c.skillTricks=[{id:'trick',name:'Trick',levelBought:0}];c.powerPointsUsed=1;
 const copy=R.validateImport(c);assert.deepEqual(copy.powers,c.powers);assert.deepEqual(copy.skillTricks,c.skillTricks);assert.notEqual(copy.id,c.id);
 assert.throws(()=>R.validateImport({...c,skillTricks:{}}));assert.throws(()=>R.validateImport({...c,skillTricks:[{id:'bad',name:'Bad',levelBought:9}]}));
});
