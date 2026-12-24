import type { JobInput } from './model';

export async function extractJob():Promise<JobInput> {
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  if(!tab?.id) throw new Error('No active job listing tab. Paste the description manually.');
  const [result]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>{
    const clean=(t:string)=>t.replace(/\n{3,}/g,'\n\n').trim().slice(0,35000);
    const plain=(html:string)=>{ const doc=new DOMParser().parseFromString(html,'text/html'); return doc.body.textContent??''; };
    const jobs: Record<string,unknown>[]=[];
    function visit(value:unknown) {
      if(Array.isArray(value)) {value.forEach(visit);return;}
      if(!value||typeof value!=='object')return;
      const item=value as Record<string,unknown>;
      if([item['@type']].flat().includes('JobPosting') && typeof item.description==='string')jobs.push(item);
      if(item['@graph'])visit(item['@graph']);
    }
    document.querySelectorAll('script[type="application/ld+json"]').forEach(el=>{try{visit(JSON.parse(el.textContent??''));}catch{/* malformed metadata */}});
    // Use structured job data only when it identifies a single posting.
    if(jobs.length===1){const job=jobs[0]!;const org=job.hiringOrganization as Record<string,unknown>|undefined; const name=typeof org?.name==='string'?org.name:''; const title=typeof job.title==='string'?job.title:'';return {text:clean([title,name,plain(String(job.description))].join('\n')),url:location.href,titleHint:title||document.title};}
    const selectors=['.jobs-description__content','.jobs-box__html-content','#job-details','[data-testid="jobDescriptionText"]','#jobDescriptionText','[data-automation-id="jobPostingDescription"]','[itemprop="description"]','.job-description','.job-details','article','main'];
    const candidates=selectors.flatMap(selector=>Array.from(document.querySelectorAll<HTMLElement>(selector))).filter(el=>el.getClientRects().length&&el.innerText.trim().length>120);
    const best=candidates.find(el=>el.innerText.length>300&&el.innerText.length<35000)??candidates[0];
    const text=best?.innerText??document.body.innerText;
    return {text:clean(text),url:location.href,titleHint:document.title};
  }});
  if(!result?.result?.text || result.result.text.length<80) throw new Error('No usable job description detected. Paste it manually.');
  return result.result;
}
