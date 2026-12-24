import React from 'react';
import { describe,it,expect } from 'vitest';
import { renderToBuffer } from '@react-pdf/renderer';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { DEFAULT_LAYOUT, withIds } from '../lib/model';
import { ResumeDocument } from '../lib/pdf-template';

describe('PDF template',()=>{
  it('produces a one-page text-based PDF with all synthetic claims intact',async()=>{
    const resume=withIds({name:'Example Engineer',headline:'Software Engineer',contacts:['engineer@example.test','https://example.test'],sections:[{heading:'Experience',entries:[{title:'Example Company',subtitle:'Software Engineer',detail:'2023 - Present',lines:[{text:'Developed Java and Spring Boot REST APIs, reducing latency by 20%.',bullet:true},{text:'Implemented integration tests and improved reliability across payment services.',bullet:true}]}]},{heading:'Technical Skills',entries:[{title:'Languages and tools',subtitle:'',detail:'',lines:[{text:'Java, Spring Boot, SQL, Git, Docker',bullet:false}]}]},{heading:'Education',entries:[{title:'Example University',subtitle:'B.Tech. in Computer Science',detail:'2019 - 2023',lines:[]}]}]});
    const bytes=await renderToBuffer(<ResumeDocument resume={resume} layout={DEFAULT_LAYOUT}/>);
    const document=await getDocument({data:new Uint8Array(bytes),useSystemFonts:true}).promise;
    expect(document.numPages).toBe(1);
    const page=await document.getPage(1);const content=await page.getTextContent();const text=content.items.map(i=>'str'in i?i.str:'').join(' ');
    expect(text).toContain('Example Engineer');expect(text).toContain('Spring Boot');expect(text).toContain('20%');expect(text).toContain('Example University');
    await document.destroy();mkdirSync('.output/smoke',{recursive:true});writeFileSync('.output/smoke/synthetic-resume.pdf',bytes);
  },15000);
});
