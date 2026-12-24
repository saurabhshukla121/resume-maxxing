import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc=workerUrl;
export interface PdfInspection { pageCount:number; text:string; inBounds:boolean }
export async function inspectPdf(bytes:ArrayBuffer):Promise<PdfInspection> {
  const task=getDocument({data:new Uint8Array(bytes.slice(0)),stopAtErrors:true});
  const doc=await task.promise;
  try {
    const pages:string[]=[]; let inBounds=true;
    for(let i=1;i<=doc.numPages;i++) {
      const page=await doc.getPage(i); const viewport=page.getViewport({scale:1}); const content=await page.getTextContent();
      const chunks:string[]=[];
      for(const item of content.items) if('str'in item){
        chunks.push(item.str+(item.hasEOL?'\n':' '));
        const [, , , , x=0,y=0]=item.transform;
        if(item.str.trim()&&(x < -1 || y < -1 || x+item.width>viewport.width+1 || y+item.height>viewport.height+1))inBounds=false;
      }
      pages.push(chunks.join('')); page.cleanup();
    }
    return {pageCount:doc.numPages,text:pages.join('\n'),inBounds};
  } finally { await doc.destroy(); }
}
export async function extractResumePdf(file:File):Promise<{raw:string;bytes:ArrayBuffer}> {
  if(file.size>10*1024*1024)throw new Error('Upload a text-based PDF smaller than 10 MB.');
  const bytes=await file.arrayBuffer(); const inspection=await inspectPdf(bytes);
  if(inspection.text.trim().length<70)throw new Error('This PDF does not contain enough extractable text. Export a text-based PDF from Overleaf.');
  return {raw:inspection.text,bytes};
}
