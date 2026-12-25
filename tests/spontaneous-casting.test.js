import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {spontaneousKind,conversionOptions,spontaneousEnergyImportErrors,validateSpontaneousCastingRules,spontaneousCastingRules,spontaneousCastingQuotes} from '../src/engine/spontaneous-casting.js';

const compendium=JSON.parse(await readFile(new URL('../public/compendium.json',import.meta.url),'utf8'));
const list=classId=>compendium.filter(e=>e.kind==='spell'&&e.meta?.levels?.[classId]!==undefined).map(e=>({spellId:e.id,name:e.name,level:e.meta.levels[classId]}));

test('good clerics convert to cure, evil to inflict, neutral by recorded choice (PHB pp. 32-33)',()=>{
 assert.equal(spontaneousKind({classId:'cleric',alignment:'Neutral good'}).kind,'cure');
 assert.equal(spontaneousKind({classId:'cleric',alignment:'Chaotic evil',energy:'positive'}).kind,'inflict','alignment wins over a stray choice');
 assert.deepEqual(spontaneousKind({classId:'cleric',alignment:'True neutral'}),{kind:null,needsChoice:true,source:'PHB 32, PHB 33'});
 assert.equal(spontaneousKind({classId:'cleric',alignment:'Lawful neutral',energy:'negative'}).kind,'inflict');
 assert.equal(spontaneousKind({classId:'druid',alignment:'Neutral'}).kind,'summon');
 assert.equal(spontaneousKind({classId:'wizard',alignment:'Neutral good'}).kind,null);
});

test('conversion spells are of the same level or lower; cure and inflict are whole words',()=>{
 const cure=conversionOptions({classId:'cleric',kind:'cure',candidates:list('cleric'),maxLevel:3});
 assert.deepEqual(cure.map(s=>s.name),['Cure Serious Wounds','Cure Moderate Wounds','Cure Light Wounds','Cure Minor Wounds']);
 assert.ok(!conversionOptions({classId:'cleric',kind:'cure',candidates:list('cleric'),maxLevel:9}).some(s=>s.name==='Obscure Object'),'SPN-004');
 assert.equal(conversionOptions({classId:'cleric',kind:'inflict',candidates:list('cleric'),maxLevel:5})[0].name,'Inflict Light Wounds, Mass');
 const sna=conversionOptions({classId:'druid',kind:'summon',candidates:list('druid'),maxLevel:4});
 assert.equal(sna.length,4);assert.match(sna[0].name,/^Summon Nature.s Ally IV$/);
 assert.deepEqual(conversionOptions({classId:'druid',kind:'cure',candidates:list('druid'),maxLevel:4}),[]);
});

test('the recorded energy choice and the data are validated',()=>{
 assert.deepEqual(spontaneousEnergyImportErrors(undefined),[]);
 assert.deepEqual(spontaneousEnergyImportErrors('negative'),[]);
 assert.equal(spontaneousEnergyImportErrors('both').length,1);
 assert.deepEqual(validateSpontaneousCastingRules(spontaneousCastingRules),[]);
 assert.equal(spontaneousCastingQuotes().length,3);
});
