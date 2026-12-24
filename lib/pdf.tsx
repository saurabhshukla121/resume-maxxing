import { pdf } from '@react-pdf/renderer';
import { ResumeDocument } from './pdf-template';
import { DEFAULT_LAYOUT, type Check, type Layout, type PdfResult, type Resume } from './model';
import { inspectPdf } from './pdf-reader';

export const normalizedPdfText=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,'').replace(/[\u2010-\u2015]/g,'-').trim();
export function expectedText(resume:Resume):string[] {
  return [resume.name,resume.headline,...resume.contacts,...resume.sections.filter(s=>s.entries.length).flatMap(s=>[s.heading,...s.entries.flatMap(e=>[e.title,e.detail,e.subtitle,...e.lines.map(l=>l.text)])])].filter(s=>s.trim());
}
export function validateText(resume:Resume,actual:string) {
  const source=normalizedPdfText(actual);const missing=expectedText(resume).filter(s=>!source.includes(normalizedPdfText(s)));return missing;
}
export function layoutCandidates(base:Layout=DEFAULT_LAYOUT):Layout[] {
  // Bounded auto-fit. No silently discarded facts or unreadably tiny fonts.
  const candidates=[base,{...base,sectionGap:Math.min(base.sectionGap,5),lineGap:Math.min(base.lineGap,1.3)},{...base,sectionGap:Math.min(base.sectionGap,4),lineGap:Math.min(base.lineGap,0.8),margin:Math.min(base.margin,32)},{...base,sectionGap:Math.min(base.sectionGap,3),lineGap:Math.min(base.lineGap,0.5),margin:Math.min(base.margin,29),fontSize:Math.min(base.fontSize,10)},{...base,sectionGap:3,lineGap:0.4,margin:29,fontSize:9.5}];
  return candidates.filter((candidate,i)=>candidates.findIndex(c=>JSON.stringify(c)===JSON.stringify(candidate))===i);
}
export async function generatePdf(resume:Resume,base:Layout=DEFAULT_LAYOUT,onProgress?:(step:number,total:number)=>void):Promise<PdfResult> {
  if(!resume.name.trim()||!resume.sections.some(s=>s.entries.some(e=>e.title.trim()||e.lines.some(l=>l.text.trim()))))throw new Error('The resume needs a name and at least one populated section.');
  let last:PdfResult|undefined;
  const candidates=layoutCandidates(base);
  for(const [index,layout] of candidates.entries()){
    onProgress?.(index+1,candidates.length);
    const blob=await pdf(<ResumeDocument resume={resume} layout={layout}/>).toBlob();
    const inspected=await inspectPdf(await blob.arrayBuffer());
    const missing=validateText(resume,inspected.text);
    const checks:Check[]=[
      {label:'Exactly one page',pass:inspected.pageCount===1,detail:`${inspected.pageCount} page(s)`},
      {label:'Machine-readable text',pass:inspected.text.trim().length>50,detail:'Text extraction from the generated PDF'},
      {label:'All approved content present',pass:missing.length===0,detail:missing.length?`${missing.length} text block(s) missing or changed`:'All expected text blocks detected'},
      {label:'Text inside page boundaries',pass:inspected.inBounds,detail:'Coordinate-based overflow check'},
      {label:'Contact details present',pass:resume.contacts.some(c=>/@|https?:\/\/|\d{6,}/.test(c)),detail:'Email, phone or web link'},
      {label:'Recognizable sections',pass:resume.sections.some(s=>/experience|education|skills|projects/i.test(s.heading)),detail:'Standard resume section headings'},
    ];
    const valid=checks.slice(0,4).every(c=>c.pass);
    last={blob,layout,checks,pageCount:inspected.pageCount,valid};if(valid)return last;
  }
  if(!last)throw new Error('PDF rendering could not start.');
  return last;
}
