import test from 'node:test';
import assert from 'node:assert/strict';
import {domainCasterLevelBonus,domainCasterLevelExplanation,spellDescriptors,spellSubschools,validateDomainCasterLevelRules,domainCasterLevelQuotes} from '../src/engine/domain-caster-level.js';

test('alignment, healing and divination spells are cast at +1 caster level with the matching domain (PHB pp. 186-187)',()=>{
 const bonus=(domains,schoolLine)=>domainCasterLevelBonus({domains,schoolLine}).bonus;
 assert.equal(bonus(['good','sun'],'Abjuration [Good]'),1);
 assert.equal(bonus(['evil'],'Abjuration [Good]'),0);
 assert.equal(bonus(['evil'],'Necromancy [Evil]'),1);
 assert.equal(bonus(['law'],'Evocation [Lawful]'),1);
 assert.equal(bonus(['chaos'],'Abjuration [Chaotic]'),1);
 assert.equal(bonus(['healing'],'Conjuration (Healing)'),1);
 assert.equal(bonus(['healing'],'Conjuration (Creation)'),0);
 assert.equal(bonus(['knowledge'],'Divination (Scrying)'),1);
 assert.equal(bonus(['knowledge'],'Evocation [Force]'),0);
 assert.equal(bonus([],'Abjuration [Good]'),0);
 assert.equal(bonus(['good'],'Evocation [Good, Lawful]'),1,'several descriptors');
 assert.equal(bonus(['law','knowledge'],'Divination [Lawful]'),2,'DCL-002: one per matching domain, DM review');
 assert.match(domainCasterLevelExplanation(domainCasterLevelBonus({domains:['good'],schoolLine:'Evocation [Good]'})),/\+1 Good domain \(PHB 187\)/);
 assert.deepEqual(spellDescriptors('Enchantment (Compulsion) [Mind-Affecting]'),['mind-affecting']);
 assert.deepEqual(spellSubschools('Conjuration (Healing)'),['healing']);
});

test('domain caster level data is complete and quoted',()=>{
 assert.deepEqual(validateDomainCasterLevelRules(),[]);
 assert.equal(domainCasterLevelQuotes().length,8);
});
