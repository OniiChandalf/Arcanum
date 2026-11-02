import {validateImportPrerequisite,validateIdentity,validReference} from './identity.mjs';
import policy from '../../src/rules-data/modifier-stacking.json' with {type:'json'};
import {object,text,isHash} from './registry.mjs';
export const categories=['feat','spell','race','base-class','prestige-class','class-feature','skill','equipment','magic-item','monster','condition'];
const types=['untyped','alchemical','armor','circumstance','competence','deflection','dodge','enhancement','insight','luck','morale','natural','profane','racial','resistance','sacred','shield','size'];
const only=(v,keys)=>Object.keys(v).every(k=>keys.includes(k));
function featSchema(m){
 const errors=[];
 if(!object(m)||!only(m,['featType','fighterBonus','benefits'])||!text(m.featType)||typeof m.fighterBonus!=='boolean'||!Array.isArray(m.benefits)||!m.benefits.length)return ['Invalid feat-specific mechanics'];
 for(const b of m.benefits){
  if(!object(b)||!only(b,['kind','stat','operation','value','type','sourceId','condition','when'])||b.kind!=='modifier'||!['initiative','fort','ref','will'].includes(b.stat)||!policy.supportedOperations.includes(b.operation)||!Number.isFinite(b.value)||!types.includes(b.type)||!text(b.sourceId))errors.push('Unsupported effect expression; only registered additive initiative/save modifiers supported');
  if(b?.condition!==undefined&&!text(b.condition))errors.push('Invalid modifier condition');
  if(b?.when!==undefined&&(!object(b.when)||Object.values(b.when).some(v=>!['string','number','boolean'].includes(typeof v)||typeof v==='number'&&!Number.isFinite(v))))errors.push('Invalid context applicability');
 }
 return errors;
}
// New categories register a distinct schema here. No arbitrary expression evaluator.
export const categorySchemas={feat:featSchema};
export function validateRule(rule){
 const errors=[];
 if(!object(rule))return ['Rule must be an object'];
 const fields=['schemaVersion','id','name','category','ruleSet','source','extraction','sourceFacts','mechanics','dependencies','prerequisites','exceptions','relatedRules','errataRefs','implementation','tests','licensing','identity'];
 if(!only(rule,fields))errors.push('Unknown rule fields (including self-asserted verification)');
 if(rule.schemaVersion!==1||!text(rule.id)||!/^[-a-z0-9.]+$/.test(rule.id)||!text(rule.name)||!categories.includes(rule.category)||!text(rule.ruleSet))errors.push('Invalid rule identity/category');
 const s=rule.source;
 if(!object(s)||!only(s,['bookId','fileId','fileSha256','section','anchor','pdfPage','pdfPageEnd','sectionSha256','identityEvidence','edition','version','originalFileId','originalFileSha256'])||!text(s.bookId)||!text(s.fileId)||!text(s.section)||!isHash(s.fileSha256)||!isHash(s.sectionSha256)||!(text(s.anchor)||Number.isInteger(s.pdfPage)&&s.pdfPage>0))errors.push('Missing/invalid source reference or fingerprint');
 if(object(s)){
  if(s.anchor!==undefined&&!text(s.anchor)||s.edition!==undefined&&!text(s.edition)||s.version!==undefined&&s.version!==null&&!text(s.version))errors.push('Invalid source identity metadata');
  if(s.pdfPage!==undefined&&(!Number.isInteger(s.pdfPage)||s.pdfPage<1)||s.pdfPageEnd!==undefined&&(!Number.isInteger(s.pdfPageEnd)||!Number.isInteger(s.pdfPage)||s.pdfPageEnd<s.pdfPage))errors.push('Invalid source page range');
  if((s.originalFileId!==undefined||s.originalFileSha256!==undefined)&&(!text(s.originalFileId)||!isHash(s.originalFileSha256)))errors.push('Invalid original document identity/fingerprint');
 }
 if(rule.extraction?.status!=='EXTRACTED'||!text(rule.extraction?.method))errors.push('Invalid extraction status');
 if(rule.extraction?.toolVersion!==undefined&&!text(rule.extraction.toolVersion))errors.push('Invalid extraction tool version');
 if(!object(rule.sourceFacts)||!only(rule.sourceFacts,['benefit','special'])||!text(rule.sourceFacts.benefit)||!(rule.sourceFacts.special===null||text(rule.sourceFacts.special)))errors.push('Invalid source facts');
 for(const key of ['dependencies','relatedRules'])if(!Array.isArray(rule[key])||rule[key].some(x=>!validReference(x)))errors.push('Invalid '+key);
 for(const key of ['exceptions','errataRefs'])if(!Array.isArray(rule[key])||rule[key].some(x=>!text(x))||new Set(rule[key]).size!==rule[key].length)errors.push('Invalid '+key);
 errors.push(...validateIdentity(rule));
 if(rule.prerequisites!==null)errors.push(...validateImportPrerequisite(rule.prerequisites).map(e=>'Prerequisite: '+e));
 if(!object(rule.implementation)||!['NOT_INTEGRATED','PARTIAL','ENGINE_SUPPORTED'].includes(rule.implementation.status)||!Array.isArray(rule.implementation.adapters)||rule.implementation.adapters.some(x=>!text(x)))errors.push('Invalid implementation status');
 if(!object(rule.tests)||!['UNTESTED','TESTED'].includes(rule.tests.status)||!Array.isArray(rule.tests.references)||rule.tests.references.some(x=>!text(x))||rule.tests.status==='TESTED'&&!rule.tests.references.length)errors.push('Invalid test status');
 if(!object(rule.licensing)||!only(rule.licensing,['status','publication'])||!['OGL-1.0a','proprietary','unknown'].includes(rule.licensing.status)||!['hold','reviewed-open-content'].includes(rule.licensing.publication))errors.push('Invalid rule licensing');
 const schema=Object.hasOwn(categorySchemas,rule.category)?categorySchemas[rule.category]:null;
 if(!schema)errors.push('Unsupported category schema: '+rule.category);else errors.push(...schema(rule.mechanics));
 return errors;
}
export function prerequisiteIds(node){
 if(!node)return [];
 return node.op==='feat'?node.ids||[]:(node.children||[]).flatMap(prerequisiteIds);
}
