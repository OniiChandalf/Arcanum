import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {evaluateModifiers as evaluate} from '../src/engine/modifiers.js';
const m=(type,value,sourceId)=>({type,value,sourceId,source:sourceId});
test('shared typed bonuses and penalties select highest and worst separately',()=>{
 const r=evaluate([m('luck',2,'a'),m('luck',4,'b'),m('luck',-1,'c'),m('luck',-3,'d')],{base:5});assert.equal(r.total,6);assert.equal(r.modifiers.filter(x=>x.applied).length,2);assert.match(r.modifiers[0].reason,/b/);
});
test('source and circumstance exceptions retain the extracted AC behavior',()=>{
 for(const type of ['untyped','dodge','circumstance','racial'])assert.equal(evaluate([m(type,2,'a'),m(type,3,'b'),m(type,4,'a')]).total,7);
 assert.equal(evaluate([{...m('circumstance',2,'a'),stackingId:'SAME'},{...m('circumstance',4,'b'),stackingId:'same'}]).total,4);
});
test('activation, character conditions and generic context equality combine before stacking',()=>{
 const r=evaluate([{...m('luck',10,'a'),active:false},{...m('luck',8,'b'),condition:'prone'},{...m('luck',6,'c'),when:{attackKind:'ranged',touch:true}},m('luck',2,'d')],{conditions:['prone'],context:{attackKind:'melee',touch:true}});assert.equal(r.total,8);assert.match(r.modifiers[2].reason,/attackKind/);
});
test('statistic filtering allows future consumers without combining separate stats',()=>{
 const rows=[{...m('resistance',3,'cloak'),stat:'saves'},{...m('competence',5,'tool'),stat:'skills'}];assert.equal(evaluate(rows,{base:4,stat:'saves'}).total,7);assert.equal(evaluate(rows,{base:2,stat:'skills'}).total,7);
});
test('additive is the only executable operation, legacy operation omission is addition',()=>{
 const r=evaluate([{...m('untyped',100,'a'),operation:'replace-base'},{...m('untyped',2,'b'),operation:'multiply'},{...m('untyped',3,'c'),operation:'add'},m('untyped',1,'d')],{base:10});assert.equal(r.total,14);assert.match(r.modifiers[0].reason,/Unsupported modifier operation/);assert.match(r.modifiers[1].reason,/Unsupported modifier operation/);
});
test('invalid values, requirements and missing context fail closed',()=>{
 const r=evaluate([null,m('luck',Infinity,'a'),{...m('luck',4,'b'),when:{x:()=>true}},{...m('luck',5,'c'),when:{unknown:true}}]);assert.equal(r.total,0);assert.ok(r.modifiers.every(x=>!x.applied));assert.throws(()=>evaluate([],{base:NaN}),/finite/);
});
test('source references and metadata survive traces and evaluation is pure and repeatable',()=>{
 const rows=[{...m('untyped',2,'rule'),sourceRef:{bookId:'player-s-handbook',pdfPage:172},duration:'manual',when:{touch:true}}],before=structuredClone(rows),args={base:10,context:{touch:true}};const r=evaluate(rows,args);assert.deepEqual(r,evaluate(rows,args));assert.deepEqual(rows,before);assert.deepEqual(r.modifiers[0].sourceRef,rows[0].sourceRef);assert.equal(r.total,12);
});
test('statistic-specific exclusions stay outside the shared stacking layer',()=>{
 const r=evaluate([m('armor',4,'mail'),m('deflection',1,'ring')],{base:10,applicability:x=>x.type==='armor'?'Adapter excludes armor':''});assert.equal(r.total,11);assert.equal(r.modifiers[0].reason,'Adapter excludes armor');
});
test('stacking rule data fingerprints resolve to the uploaded PHB extraction',()=>{
 const policy=JSON.parse(readFileSync(new URL('../src/rules-data/modifier-stacking.json',import.meta.url)));const book=JSON.parse(readFileSync(new URL('../public/books/player-s-handbook.json',import.meta.url)));for(const p of policy.source.pages)assert.equal(createHash('sha256').update(book.pages[p.pdfPage-1].text).digest('hex'),p.extractedPageSha256);
});
