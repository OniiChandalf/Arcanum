import React from 'react';
function RequirementNode({node}){
 return <li className={'requirement-'+node.status}><span className="requirement-status">{node.status==='met'?'Met':node.status==='unmet'?'Missing':'Review'}</span><strong>{node.label}</strong>{node.reason&&<p>{node.reason}</p>}{node.op==='feat'&&node.actual&&<p>Selected: {node.actual}</p>}{node.children?.length>0&&<ul>{node.children.map((child,i)=><RequirementNode key={i} node={child}/>)}</ul>}</li>;
}
export function PrerequisiteReport({report,level}){
 if(!report.rule)return <p className="notice slim prerequisite-review">Some prerequisites may require manual review. This feat has no verified structured prerequisite check yet.</p>;
 const source=report.rule.source;
 return <details className="prerequisite-inspector" open><summary>Prerequisite check: {report.status==='met'?'requirements met':report.status==='unmet'?'requirements missing':'review needed'}</summary><p>Current level {level} selection. Earlier acquisition levels and continued feat use are not checked here.</p><ul aria-label="Prerequisite results"><RequirementNode node={report.trace}/></ul><a className="text-link" href={'/api/pdfs/'+source.pdfId+'.pdf#page='+source.pdfPage} target="_blank" rel="noreferrer">{source.title}, p. {source.printedPage} · {source.section}</a></details>;
}
