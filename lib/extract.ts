import type { JobInput } from './model';

export interface JobSite { tabId: number; origin: string; hostname: string; permission: string }

export class JobSiteAccessRequired extends Error {
  constructor(public readonly site: JobSite) {
    super(`Resume Maxxing needs permission to read ${site.hostname}. Grant access to this site below, or paste the job description manually.`);
    this.name = 'JobSiteAccessRequired';
  }
}

export function jobSiteFromTab(tab: Pick<chrome.tabs.Tab, 'id'|'url'>): JobSite {
  if(tab.id===undefined || !tab.url) throw new Error('No accessible job listing tab. Open the listing, then try again.');
  const url=new URL(tab.url);
  if(!['https:','http:'].includes(url.protocol) || url.hostname==='chromewebstore.google.com' || (url.hostname==='chrome.google.com'&&url.pathname.startsWith('/webstore'))) {
    throw new Error('Chrome does not allow reading this type of page. Open a regular job listing or paste the description manually.');
  }
  // Chrome match patterns use the scheme and hostname, not a port or URL path.
  return {tabId:tab.id,origin:url.origin,hostname:url.hostname,permission:`${url.protocol}//${url.hostname}/*`};
}

async function activeSite(): Promise<JobSite> {
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  if(!tab) throw new Error('No active job listing tab. Paste the description manually.');
  return jobSiteFromTab(tab);
}

export async function extractJob():Promise<JobInput> {
  return extractSite(await activeSite());
}

// Call directly from the Grant site access button. The permission request must
// precede async tab lookups to preserve Chrome's user gesture requirement.
export async function grantJobSiteAccess(site: JobSite):Promise<JobInput> {
  const granted=await chrome.permissions.request({origins:[site.permission]});
  if(!granted) throw new Error(`Access to ${site.hostname} was not granted. You can paste the job description manually or try again.`);
  const current=await activeSite();
  if(current.tabId!==site.tabId||current.origin!==site.origin) throw new Error('The active tab changed. Click Read current page again for the job listing you want.');
  try { return await extractSite(current); }
  catch(err) {
    if(err instanceof JobSiteAccessRequired) throw new Error('Chrome is still blocking access to this site. Open the job listing, click the Resume Maxxing toolbar icon, and check its Site access setting. Alternatively, paste the JD manually.');
    throw err;
  }
}

async function extractSite(site: JobSite):Promise<JobInput> {
  try {
    const [result]=await chrome.scripting.executeScript({target:{tabId:site.tabId},func:()=>{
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
    if(new URL(result.result.url).origin!==site.origin) throw new Error('The job listing navigated while being read. Click Read current page again.');
    return result.result;
  } catch(err) {
    const message=err instanceof Error?err.message:String(err);
    if(/cannot access contents of|cannot access (?:a |the )?page|missing host permission|must request permission|permission to access|not allowed to access/i.test(message)) throw new JobSiteAccessRequired(site);
    throw err;
  }
}
