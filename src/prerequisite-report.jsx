import React from 'react';
import {equipCatalog} from './rules.js';
// Feat choices are stored as IDs (for example a weapon's equipment ID); show their names.
const choiceName=value=>String(value).split(', ').map(v=>equipCatalog.find(e=>e.id===v)?.name||v).join(', ');
export function RequirementNode({node}){
 return <li className={'requirement-'+node.status}><span className="requirement-status">{node.status==='met'?'Met':node.status==='unmet'?'Missing':'Review'}</span><strong>{node.label}</strong>{node.reason&&<p>{node.reason}</p>}{node.op==='feat'&&node.actual&&<p>Selected: {choiceName(node.actual)}</p>}{node.children?.length>0&&<ul>{node.children.map((child,i)=><RequirementNode key={i} node={child}/>)}</ul>}</li>;
}
export function PrerequisiteReport({report,level}){
 if(!report.rule)return <p className="notice slim prerequisite-review">Some prerequisites may require manual review. This feat has no verified structured prerequisite check yet.</p>;
 const source=report.rule.source;
 return <details className="prerequisite-inspector" open><summary>Prerequisite check: {report.status==='met'?'requirements met':report.status==='unmet'?'requirements missing':'review needed'}</summary><p>Current level {level} selection. Earlier acquisition levels and continued feat use are not checked here.</p><ul aria-label="Prerequisite results"><RequirementNode node={report.trace}/></ul><a className="text-link" href={'/api/pdfs/'+source.pdfId+'.pdf#page='+source.pdfPage} target="_blank" rel="noreferrer">{source.title}, p. {source.printedPage} · {source.section}</a></details>;
}
// Prestige class entry check (DMG p. 176): evaluated on the character as it
// stands before the new level.
const BOOK_TITLES={'dungeon-master-s-guide':'Dungeon Master’s Guide','player-s-handbook':'Player’s Handbook'};
export function ClassEntryReport({report,className}){
 if(!report.rule)return <p className="notice warning class-entry-review">Review {className}’s entry requirements with your DM before taking its first level. This class has no verified automatic entry check yet.</p>;
 const sources=report.rule.sources;
 return <details className="prerequisite-inspector class-entry-inspector" open><summary>Entry requirements: {report.status==='met'?'requirements met':report.status==='unmet'?'requirements missing':'review needed'}</summary><p>Checked against your character at level {report.characterLevel}, before this level. Feats, skill ranks and ability increases from the new level do not count.</p><ul aria-label="Entry requirement results"><RequirementNode node={report.trace}/></ul>{sources.map((s,i)=><a key={i} className="text-link" href={'/api/pdfs/'+s.bookId+'.pdf#page='+s.pdfPage} target="_blank" rel="noreferrer">{BOOK_TITLES[s.bookId]||s.bookId}, p. {s.printedPage} · {s.section}</a>)}{report.rule.limitations.length>0&&<ul className="muted small-text class-entry-limits">{report.rule.limitations.map((l,i)=><li key={i}>{l}</li>)}</ul>}</details>;
}
