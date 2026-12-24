import { resumeEvidence, resumeText, type Analysis, type Decision, type Fact, type MatchResult, type Proposal, type Requirement, type Resume } from './model';

const normalize=(value:string)=>value.toLowerCase().normalize('NFKC').replace(/[\u2010-\u2015]/g,'-').replace(/\s+/g,' ').trim();
const escapeRegExp=(value:string)=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const termExists=(haystack:string,term:string)=>!!normalize(term)&&new RegExp(`(^|[^a-z0-9+#])${escapeRegExp(normalize(term))}(?=$|[^a-z0-9+#])`,'i').test(normalize(haystack));
const numericClaims=(s:string)=>s.match(/\b\d+(?:[.,]\d+)*(?:\s?(?:%|[kKmM]))?/g)?.map(x=>x.replace(/\s/g,''))??[];

export function sanitizeAnalysis(analysis:Analysis,resume:Resume,facts:Fact[],jd:string):{analysis:Analysis;omitted:string[]} {
  const evidence=resumeEvidence(resume,facts);
  const lines=new Map(resume.sections.flatMap(s=>s.entries.flatMap(e=>e.lines.map(l=>[l.id,l.text] as const))));
  const entries=new Set(resume.sections.flatMap(s=>s.entries.map(e=>e.id)));
  const targetContext=new Map(resume.sections.flatMap(s=>s.entries.flatMap(e=>[e.id,...e.lines.map(l=>l.id)].map(target=>[target,{entry:e,heading:s.heading}] as const))));
  const seenRequirements=new Set<string>(), seenLabels=new Set<string>();
  const requirements=analysis.requirements.filter(r=>{
    const label=normalize(r.label); if(seenRequirements.has(r.id)||seenLabels.has(label)||!normalize(jd).includes(normalize(r.quote)))return false;
    seenRequirements.add(r.id);seenLabels.add(label);return true;
  }).map(r=>({...r,aliases:r.aliases.filter(x=>x.length>=2&&x.length<=80)}));
  const targets=new Set<string>(),proposalIds=new Set<string>(), omitted:string[]=[];
  const proposals=analysis.proposals.filter(p=>{
    const source=p.evidenceIds.map(x=>evidence.get(x));
    let reason='';
    if(proposalIds.has(p.id)) reason='duplicate proposal';
    else if(p.operation==='add' ? !entries.has(p.targetId)||!!p.before : !lines.has(p.targetId)||lines.get(p.targetId)!==p.before) reason='invalid target or stale source';
    else if(p.operation!=='add' && targets.has(p.targetId))reason='overlapping edit';
    else if(p.operation==='remove' ? !!p.after : !p.after || p.before===p.after)reason='invalid replacement';
    else if(!source.length||source.some(x=>x===undefined))reason='missing evidence';
    else if(p.operation!=='add'&&!p.evidenceIds.includes(p.targetId))reason='target not cited as evidence';
    else if(targetContext.has(p.targetId)&&/experience|employment|work history|project/i.test(targetContext.get(p.targetId)!.heading)&&p.evidenceIds.some(sourceId=>sourceId!==targetContext.get(p.targetId)!.entry.id&&!targetContext.get(p.targetId)!.entry.lines.some(line=>line.id===sourceId)))reason='evidence is from a different experience or project';
    else if(p.requirementIds.some(x=>!seenRequirements.has(x)))reason='invalid job requirement reference';
    else if(numericClaims(p.after).some(x=>!numericClaims(source.join(' ')).includes(x)))reason='unsupported numerical claim';
    else if(p.operation==='replace'&&numericClaims(p.before).some(x=>!numericClaims(p.after).includes(x)))reason='removed numerical evidence';
    if(reason){omitted.push(`${p.operation}: ${reason}`);return false;}
    proposalIds.add(p.id);if(p.operation!=='add')targets.add(p.targetId);return true;
  });
  return {analysis:{...analysis,requirements,proposals},omitted};
}
export function applyProposals(original:Resume,proposals:Proposal[],decisions:Record<string,Decision>):Resume {
  const copy=structuredClone(original);
  for(const p of proposals.filter(p=>decisions[p.id]==='approve')){
    for(const section of copy.sections) for(const entry of section.entries) {
      if(p.operation==='add'&&entry.id===p.targetId)entry.lines.push({id:`added-${p.id}`,text:p.after,bullet:entry.lines[0]?.bullet??true});
      if(p.operation==='replace'){const line=entry.lines.find(l=>l.id===p.targetId);if(line&&line.text===p.before)line.text=p.after;}
      if(p.operation==='remove')entry.lines=entry.lines.filter(l=>!(l.id===p.targetId&&l.text===p.before));
    }
  }
  return copy;
}
const weights:Record<Requirement['category'],number>={mandatory:35,responsibilities:25,preferred:15,role:15,domain:10};
export function calculateMatch(resume:Resume,requirements:Requirement[]):MatchResult {
  const haystack=resumeText(resume).join(' ');
  return calculateTextMatch(haystack,requirements);
}
export function calculateTextMatch(haystack:string,requirements:Requirement[]):MatchResult {
  const matches=requirements.map(requirement=>({requirement,matched:[requirement.label,...requirement.aliases].some(term=>termExists(haystack,term))}));
  let earned=0, possible=0;
  for(const category of Object.keys(weights) as Requirement['category'][]){const group=matches.filter(m=>m.requirement.category===category);if(!group.length)continue;possible+=weights[category];earned+=weights[category]*group.filter(m=>m.matched).length/group.length;}
  return {score:possible?Math.round(100*earned/possible):null,matches};
}
