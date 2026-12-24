import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateSpellSaveDc,spellAllowsNoSave,spellSchool,spellSchools,spellDcExplanation,validateSpellSaveDcRules,spellSaveDcRules,spellSaveDcQuotes} from '../src/engine/spell-dc.js';

test('spell save DC is 10 + spell level + casting ability modifier (RC p. 113, PHB p. 177)',()=>{
 const r=evaluateSpellSaveDc({spellLevel:3,abilityMod:4,abilityName:'Intelligence',school:'Evocation [Fire]'});
 assert.equal(r.dc,17);
 assert.equal(r.school,'evocation');
 assert.deepEqual(r.rows.map(x=>[x.label,x.value]),[['Base',10],['Spell level',3],['Intelligence modifier',4]]);
 assert.equal(spellDcExplanation(r),'10 Base (RC 113), +3 Spell level (RC 113), +4 Intelligence modifier (RC 113) = DC 17');
 assert.equal(evaluateSpellSaveDc({spellLevel:0,abilityMod:-1,school:'Conjuration'}).dc,9,'a negative modifier lowers the DC');
});

test('school feats add +1 each, match the main school only and do not stack with themselves',()=>{
 const feats=[{name:'Spell Focus',choice:'Illusion'},{name:'Spell Focus',choice:'Illusion'},{name:'Greater Spell Focus',choice:'Illusion'},{name:'Spell Focus',choice:'Evocation'}];
 const illusion=evaluateSpellSaveDc({spellLevel:1,abilityMod:3,school:'Illusion (Pattern) [Mind-Affecting]',feats});
 assert.equal(illusion.dc,16,'Spell Focus +1 and Greater Spell Focus +1; the duplicate Spell Focus adds nothing');
 assert.deepEqual(illusion.rows.filter(r=>r.extra).map(r=>[r.label,r.value,r.source]),[['Spell Focus (Illusion)',1,'PHB 100'],['Greater Spell Focus (Illusion)',1,'PHB 94']]);
 assert.equal(evaluateSpellSaveDc({spellLevel:1,abilityMod:3,school:'Enchantment (Compulsion)',feats}).dc,14,'no feat for enchantment');
 assert.equal(evaluateSpellSaveDc({spellLevel:1,abilityMod:3,school:'Evocation [Force]',feats}).dc,15);
 assert.equal(evaluateSpellSaveDc({spellLevel:1,abilityMod:3,school:'Illusion',feats:[{name:'Spell Focus'}]}).dc,14,'a feat without a recorded school counts for nothing');
});

test('gnomes add +1 to the DC of their illusion spells and it stacks with Spell Focus (PHB p. 17)',()=>{
 const feats=[{name:'Spell Focus',choice:'Illusion'}];
 const g=evaluateSpellSaveDc({spellLevel:1,abilityMod:2,abilityName:'Charisma',school:'Illusion (Figment)',feats,raceId:'gnome'});
 assert.equal(g.dc,15);
 assert.deepEqual(g.rows.filter(r=>r.extra).map(r=>r.label),['Spell Focus (Illusion)','Gnome illusion spells']);
 assert.equal(evaluateSpellSaveDc({spellLevel:1,abilityMod:2,school:'Illusion (Figment)',raceId:'human'}).dc,13,'no bonus for other races');
 assert.equal(evaluateSpellSaveDc({spellLevel:1,abilityMod:2,school:'Enchantment',raceId:'gnome'}).dc,13,'no bonus for other schools');
});

test('school parsing and bad input are handled deterministically',()=>{
 assert.equal(spellSchool('Conjuration (Creation) [Acid]'),'conjuration');
 assert.equal(spellSchool(''),'');
 assert.equal(spellSchool(undefined),'');
 const r=evaluateSpellSaveDc({spellLevel:-2,abilityMod:NaN,school:undefined,feats:null});
 assert.equal(r.dc,10);
});

test('spell save DC data is complete and every quote names its page',()=>{
 assert.deepEqual(validateSpellSaveDcRules(spellSaveDcRules),[]);
 const quotes=spellSaveDcQuotes(spellSaveDcRules);
 assert.equal(quotes.length,7);
 for(const [,s] of quotes){assert.ok(s.quote&&s.extractedPageSha256&&s.pdfPage);}
 assert.deepEqual(validateSpellSaveDcRules({kind:'spell-save-dc',schemaVersion:1,base:11,formulaSources:[],feats:[],racial:[]}),['Spell save DC base must be 10.','Missing formula sources.']);
});

test('only a Saving Throw line of exactly None hides the DC',()=>{
 assert.equal(spellAllowsNoSave('None'),true);
 assert.equal(spellAllowsNoSave(' none. '),true);
 assert.equal(spellAllowsNoSave('None; see text'),false);
 assert.equal(spellAllowsNoSave('None or Will negates (harmless)'),false);
 assert.equal(spellAllowsNoSave('Will negates'),false);
 assert.equal(spellAllowsNoSave(undefined),false,'unknown lines keep the DC');
});

test('a dual-school spell belongs to both schools; a school feat counts once (RC p. 123)',()=>{
 assert.deepEqual(spellSchools('Evocation/Transmutation [Cold]'),['evocation','transmutation']);
 assert.deepEqual(spellSchools('Conjuration (Teleportation)/'),['conjuration']);
 assert.deepEqual(spellSchools('Illusion (Figment)'),['illusion']);
 const line='Conjuration/Evocation [Fire]';
 assert.equal(evaluateSpellSaveDc({spellLevel:2,abilityMod:3,school:line,feats:[{name:'Spell Focus',choice:'Evocation'}]}).dc,16,'Spell Focus for the second school applies');
 const both=evaluateSpellSaveDc({spellLevel:2,abilityMod:3,school:line,feats:[{name:'Spell Focus',choice:'Conjuration'},{name:'Spell Focus',choice:'Evocation'}]});
 assert.equal(both.dc,16,'Spell Focus for both schools adds only +1');
 assert.deepEqual(both.rows.filter(r=>r.extra).map(r=>r.label),['Spell Focus (Conjuration)']);
 assert.equal(evaluateSpellSaveDc({spellLevel:2,abilityMod:3,school:'Divination/Illusion',raceId:'gnome'}).dc,16,'gnome illusion trait applies to an illusion dual-school spell');
});
