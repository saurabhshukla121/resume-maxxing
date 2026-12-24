import { describe,it,expect } from 'vitest';
import { withIds,type Analysis,type Proposal } from '../lib/model';
import { applyProposals,calculateMatch,sanitizeAnalysis } from '../lib/tailor';

const original=withIds({name:'Example Engineer',headline:'Software Engineer',contacts:['engineer@example.test'],sections:[{heading:'Experience',entries:[{title:'Example Company',subtitle:'Developer',detail:'2023 - Present',lines:[{text:'Developed Java APIs, reducing latency by 20%.',bullet:true}]},{title:'Other Company',subtitle:'Engineer',detail:'2021 - 2023',lines:[{text:'Maintained Kubernetes deployments.',bullet:true}]}]},{heading:'Technical Skills',entries:[{title:'Languages',subtitle:'',detail:'',lines:[{text:'Java, Spring Boot',bullet:false}]}]}]});
const entry=original.sections[0]!.entries[0]!;const line=entry.lines[0]!;const other=original.sections[0]!.entries[1]!.lines[0]!;
const req={id:'r1',label:'Java',category:'mandatory' as const,quote:'Java development',aliases:[]};
const good:Proposal={id:'p1',operation:'replace',targetId:line.id,before:line.text,after:'Developed Java REST APIs, reducing latency by 20%.',reason:'Relevant terminology',evidenceIds:[line.id],requirementIds:['r1']};
const analysis=(proposals:Proposal[]):Analysis=>({company:'Example',role:'Engineer',requirements:[req],proposals,eligibilityWarnings:[]});
describe('Grounded change approval',()=>{
  it('blocks unsupported numbers, cross-employer context and duplicate edits',()=>{
    const fake={...good,id:'fake',after:'Developed Java APIs, reducing latency by 90%.'};
    const cross={...good,id:'cross',after:'Developed Java Kubernetes APIs, reducing latency by 20%.',evidenceIds:[line.id,other.id]};
    const duplicate={...good,id:'duplicate'};
    const validated=sanitizeAnalysis(analysis([fake,cross,good,duplicate]),original,[],'Java development is required.');
    expect(validated.analysis.proposals).toEqual([good]);expect(validated.omitted).toHaveLength(3);
  });
  it('blocks invented requirements and stale source text',()=>{
    const invalid={...good,before:'Different source text'};
    expect(sanitizeAnalysis(analysis([invalid]),original,[],'Nothing relevant here.').analysis.requirements).toHaveLength(0);
    expect(sanitizeAnalysis(analysis([invalid]),original,[],'Java development').analysis.proposals).toHaveLength(0);
  });
  it('does not mutate or apply rejected or pending edits',()=>{
    expect(applyProposals(original,[good],{p1:'reject'})).toEqual(original);
    expect(applyProposals(original,[good],{p1:'pending'})).toEqual(original);
    const result=applyProposals(original,[good],{p1:'approve'});expect(result.sections[0]!.entries[0]!.lines[0]!.text).toEqual(good.after);expect(line.text).toEqual(good.before);
  });
  it('counts technical requirements without matching JavaScript as Java',()=>{
    const match=calculateMatch(original,[req,{id:'r2',label:'JavaScript',category:'mandatory',quote:'JavaScript',aliases:[]}]);
    expect(match.score).toBe(50);expect(match.matches[1]!.matched).toBe(false);
  });
  it('returns unknown when there are no supported requirements',()=>expect(calculateMatch(original,[]).score).toBeNull());
});
