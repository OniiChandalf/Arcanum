import {evaluateModifiers} from './modifiers.js';
// PHB 134,136–137,171–172,203. Pure AC-only evaluation.
export function calculateArmorClass(modifiers,{dexterity=0,maxDex=Infinity,maxDexSource='armor',size=0,deniedDex=false,deniedDexSource='',dexterityOverride=null,uncanny=false,conditions=[],context}={}){
 const result={};
 for(const mode of ['normal','touch','flat',...(context?['selected']:[])]){
  const selected=mode==='selected',touch=selected?context.touch===true:mode==='touch',flat=selected?context.flatFooted===true:mode==='flat';
  const denied=deniedDex||(selected&&context.immobilized===true)||((flat||(selected&&context.invisibleAttacker===true))&&!uncanny);
  const contextual=selected&&conditions.includes('prone')&&['melee','ranged'].includes(context.attackKind)?[{source:'Prone (PHB p. 151)',sourceId:'context:prone',type:'untyped',value:context.attackKind==='melee'?-4:4}]:[];
  if(selected&&conditions.includes('helpless')&&context.attackKind==='melee')contextual.push({source:'Helpless against melee attacks (PHB p. 153)',sourceId:'context:helpless',type:'untyped',value:-4});
  const dex=Math.min(dexterity,maxDex), usedDex=dexterityOverride?dexterityOverride.value:denied?Math.min(0,dex):dex;
  const rows=[{source:'Size',sourceId:'size',type:'size',value:size},{source:'Dexterity',sourceId:'dex',type:'dexterity',value:usedDex,reason:dexterityOverride?dexterityOverride.reason:denied?(deniedDexSource==='overloaded'&&deniedDex?'Overloaded: positive Dexterity denied (PHB 162); penalties retained':'Positive Dexterity denied; penalties retained'):dex<dexterity?(['medium','heavy'].includes(maxDexSource)?'Limited by '+maxDexSource+' load maximum Dexterity (PHB 162)':'Limited by armor/shield maximum Dexterity'):'Dexterity modifier'},...modifiers,...contextual].map(m=>({...m,type:m.type==='natural-armor'?'natural':m.type||'untyped'}));
  result[mode]=evaluateModifiers(rows,{base:10,stat:'ac',conditions,context:{attackKind:selected?context.attackKind:undefined,touch,flatFooted:flat,immobilized:selected&&context.immobilized===true,invisibleAttacker:selected&&context.invisibleAttacker===true},applicability:m=>{
   if(m.acAttack&&m.acAttack!=='any'&&m.acAttack!==(selected?context.attackKind:undefined))return 'Requires '+m.acAttack+' attack context';
   if(m.acTouch&&m.acTouch!=='any'&&m.acTouch!==(touch?'touch':'normal'))return 'Requires '+m.acTouch+' attack';
   if(m.acFlat&&m.acFlat!=='any'&&m.acFlat!==(flat?'yes':'no'))return 'Requires flat-footed: '+m.acFlat;
   if(selected&&context.immobilized===true&&m.requiresMobility)return 'Immobilized: class AC bonus lost (PHB 40)';
   if(touch&&['armor','shield','natural','natural-enhancement'].includes(m.type))return 'Excluded from touch AC';
   if(denied&&m.type==='dodge'&&m.value>0)return 'Dexterity bonus denied: dodge bonus lost';
  }});
 }
 return result;
}
