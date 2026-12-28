import {afterEach,describe,expect,it,vi} from 'vitest';
import {extractJob,grantJobSiteAccess,jobSiteFromTab} from '../lib/extract';

const tab={id:7,url:'https://careers.example.test/jobs/123'};
const site=jobSiteFromTab(tab);
const jd={text:'Software Engineer. Develop backend systems and maintain production services using Java, Spring Boot and SQL.',url:tab.url,titleHint:'Software Engineer'};
function mockChrome({grant=true,fail=false,active=tab}: {grant?:boolean;fail?:boolean;active?:typeof tab}={}) {
  const query=vi.fn().mockResolvedValue([active]);
  const request=vi.fn().mockResolvedValue(grant);
  const executeScript=vi.fn();
  if(fail)executeScript.mockRejectedValue(new Error('Cannot access contents of the page. Extension manifest must request permission to access the respective host.'));
  else executeScript.mockResolvedValue([{result:jd}]);
  vi.stubGlobal('chrome',{tabs:{query},permissions:{request},scripting:{executeScript}});
  return {query,request,executeScript};
}
afterEach(()=>vi.unstubAllGlobals());
describe('job site permissions',()=>{
  it('scopes the permission to the site, not every host or a specific path',()=>{
    expect(site.permission).toBe('https://careers.example.test/*');
    expect(jobSiteFromTab({id:3,url:'http://localhost:1234/jobs'}).permission).toBe('http://localhost/*');
  });
  it('rejects restricted Chrome pages',()=>{expect(()=>jobSiteFromTab({id:9,url:'chrome://extensions/'})).toThrow(/Chrome does not allow/);expect(()=>jobSiteFromTab({id:9,url:'https://chromewebstore.google.com/detail/example'})).toThrow(/Chrome does not allow/);});
  it('uses existing temporary or granted access without prompting',async()=>{const mocks=mockChrome();expect(await extractJob()).toEqual(jd);expect(mocks.request).not.toHaveBeenCalled();});
  it('offers a site-specific permission when Chrome blocks extraction',async()=>{mockChrome({fail:true});await expect(extractJob()).rejects.toMatchObject({name:'JobSiteAccessRequired',site});});
  it('requests permission before looking up the tab and retries extraction',async()=>{const mocks=mockChrome();expect(await grantJobSiteAccess(site)).toEqual(jd);expect(mocks.request).toHaveBeenCalledWith({origins:['https://careers.example.test/*']});expect(mocks.request.mock.invocationCallOrder[0]).toBeLessThan(mocks.query.mock.invocationCallOrder[0]!);});
  it('does not extract after denied permission',async()=>{const mocks=mockChrome({grant:false});await expect(grantJobSiteAccess(site)).rejects.toThrow(/not granted/);expect(mocks.executeScript).not.toHaveBeenCalled();});
  it('does not extract from a different tab after approval',async()=>{const mocks=mockChrome({active:{...tab,id:8}});await expect(grantJobSiteAccess(site)).rejects.toThrow(/active tab changed/);expect(mocks.executeScript).not.toHaveBeenCalled();});
});
