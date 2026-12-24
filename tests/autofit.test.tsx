import { describe,it,expect,vi } from 'vitest';
import { withIds,DEFAULT_LAYOUT } from '../lib/model';
import { generatePdf,layoutCandidates,validateText } from '../lib/pdf';

// Browser PDF.js runs in a bundled Web Worker. The legacy Node build exposes
// equivalent text/page inspection for the rendering pipeline smoke test.
vi.mock('../lib/pdf-reader',async()=>{
  const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs');
  return {inspectPdf:async(bytes:ArrayBuffer)=>{
    const doc=await getDocument({data:new Uint8Array(bytes),useSystemFonts:true}).promise;
    const pages:string[]=[];
    for(let i=1;i<=doc.numPages;i++){const p=await doc.getPage(i);const content=await p.getTextContent();pages.push(content.items.map(x=>'str'in x?x.str:'').join(' '));}
    const pageCount=doc.numPages;await doc.destroy();return {pageCount,text:pages.join('\n'),inBounds:true};
  }};
});
function resumeWithLines(count:number){return withIds({name:'Test Candidate',headline:'Software Engineer',contacts:['candidate@example.test'],sections:[{heading:'Experience',entries:[{title:'Example Company',subtitle:'Engineer',detail:'2023 - Present',lines:Array.from({length:count},(_,i)=>({text:`Worked on application component ${i+1} using Java, Spring Boot, and REST APIs; developed integration tests and improved documentation for stable delivery.`,bullet:true}))}]}]});}
describe('one page export guard',()=>{
  it('creates a valid one page result without altering original content',async()=>{const resume=resumeWithLines(8);const initial=JSON.stringify(resume);const result=await generatePdf(resume);expect(result.valid).toBe(true);expect(result.pageCount).toBe(1);expect(result.blob.size).toBeGreaterThan(1000);expect(JSON.stringify(resume)).toBe(initial);},20000);
  it('refuses to call overflow a valid PDF',async()=>{const result=await generatePdf(resumeWithLines(45));expect(result.valid).toBe(false);expect(result.pageCount).toBeGreaterThan(1);expect(result.layout.fontSize).toBeGreaterThanOrEqual(9.5);},25000);
  it('checks missing text rather than only page count',()=>{expect(validateText(resumeWithLines(1),'Test Candidate')).not.toHaveLength(0);expect(layoutCandidates(DEFAULT_LAYOUT).every(x=>x.fontSize>=9.5&&x.margin>=29)).toBe(true);});
});
