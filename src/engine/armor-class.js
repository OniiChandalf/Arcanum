// PHB 134,136–137,171–172,203. Pure AC-only evaluation.
export function calculateArmorClass(modifiers,{dexterity=0,maxDex=Infinity,size=0,deniedDex=false,uncanny=false,conditions=[],context}={}){
 const result={};
 for(const mode of ['normal','touch','flat',...(context?['selected']:[])]){
  const selected=mode==='selected',touch=selected?context.touch===true:mode==='touch',flat=selected?context.flatFooted===true:mode==='flat';
  const denied=deniedDex||(selected&&context.immobilized===true)||((flat||(selected&&context.invisibleAttacker===true))&&!uncanny);
  const contextual=selected&&conditions.includes('prone')&&['melee','ranged'].includes(context.attackKind)?[{source:'Prone (PHB p. 151)',sourceId:'context:prone',type:'untyped',value:context.attackKind==='melee'?-4:4}]:[];
  const dex=Math.min(dexterity,maxDex), usedDex=denied?Math.min(0,dex):dex;
  const rows=[{source:'Size',sourceId:'size',type:'size',value:size},{source:'Dexterity',sourceId:'dex',type:'dexterity',value:usedDex,reason:denied?'Positive Dexterity denied; penalties retained':dex<dexterity?'Limited by armor/shield maximum Dexterity':'Dexterity modifier'},...modifiers,...contextual].map((m,i)=>({...m,id:i,type:m.type==='natural-armor'?'natural':m.type||'untyped',applied:true,reason:m.reason||'Applies'}));
  for(const m of rows){
   if(!Number.isFinite(m.value)){m.applied=false;m.reason='Invalid modifier; review required';}
   else if(m.active===false){m.applied=false;m.reason='Inactive source';}
   else if(m.condition&&!conditions.includes(m.condition)){m.applied=false;m.reason='Condition not active: '+m.condition;}
   else if(m.acAttack&&m.acAttack!=='any'&&m.acAttack!==(selected?context.attackKind:undefined)){m.applied=false;m.reason='Requires '+m.acAttack+' attack context';}
   else if(m.acTouch&&m.acTouch!=='any'&&m.acTouch!==(touch?'touch':'normal')){m.applied=false;m.reason='Requires '+m.acTouch+' attack';}
   else if(m.acFlat&&m.acFlat!=='any'&&m.acFlat!==(flat?'yes':'no')){m.applied=false;m.reason='Requires flat-footed: '+m.acFlat;}
   else if(touch&&['armor','shield','natural','natural-enhancement'].includes(m.type)){m.applied=false;m.reason='Excluded from touch AC';}
   else if(denied&&m.type==='dodge'&&m.value>0){m.applied=false;m.reason='Dexterity bonus denied: dodge bonus lost';}
  }
  const groups=new Map();
  for(const m of rows.filter(m=>m.applied)){
   const stacks=['untyped','dodge','circumstance','racial'].includes(m.type);
   const key=(m.value<0?'penalty:':'bonus:')+m.type+':'+(stacks?((typeof m.circumstanceId==='string'?m.circumstanceId.trim().toLowerCase():'')||m.sourceId||'row:'+m.id):'typed');
   const old=groups.get(key);
   if(!old){groups.set(key,m);continue;}
   const winner=m.value<0?(m.value<old.value?m:old):(m.value>old.value?m:old),loser=winner===m?old:m;
   loser.applied=false;loser.reason='Does not stack with '+winner.source+' ('+winner.value+')';groups.set(key,winner);
  }
  result[mode]={total:10+rows.filter(m=>m.applied).reduce((n,m)=>n+m.value,0),base:10,modifiers:rows};
 }
 return result;
}
