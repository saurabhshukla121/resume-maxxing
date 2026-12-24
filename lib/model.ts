import { z } from 'zod';

export const text = z.string().trim().max(4000);
export const DraftLineSchema = z.object({ text: text.min(1), bullet: z.boolean() });
export const DraftEntrySchema = z.object({
  title: text, subtitle: text, detail: text, lines: z.array(DraftLineSchema).max(40),
});
export const DraftSectionSchema = z.object({ heading: text.min(1), entries: z.array(DraftEntrySchema).max(30) });
export const ResumeDraftSchema = z.object({
  name: text.min(1), headline: text, contacts: z.array(text).max(12),
  sections: z.array(DraftSectionSchema).max(20),
});
export type ResumeDraft = z.infer<typeof ResumeDraftSchema>;
export type Line = z.infer<typeof DraftLineSchema> & { id: string };
export type Entry = Omit<z.infer<typeof DraftEntrySchema>, 'lines'> & { id: string; lines: Line[] };
export type Section = Omit<z.infer<typeof DraftSectionSchema>, 'entries'> & { id: string; entries: Entry[] };
export type Resume = Omit<ResumeDraft, 'sections'> & { sections: Section[] };
export interface SourceFile { name: string; type: string; bytes: ArrayBuffer }
export interface Master { id: string; resume: Resume; source: SourceFile; updated: string }
export interface Fact { id: string; text: string }
export type ProviderId = 'openai' | 'anthropic' | 'gemini' | 'compatible';
export interface ProviderSettings { provider: ProviderId; model: string; endpoint: string }
export interface JobInput { text: string; url: string; titleHint: string }
export const requirementCategories = ['mandatory', 'preferred', 'responsibilities', 'role', 'domain'] as const;
export const RequirementSchema = z.object({ id: z.string().min(1).max(100), label: text.min(1), category: z.enum(requirementCategories), quote: text.min(1), aliases: z.array(text).max(12) });
export type Requirement = z.infer<typeof RequirementSchema>;
export const ProposalSchema = z.object({
  id: z.string().min(1).max(100), operation: z.enum(['replace','remove','add']),
  targetId: z.string().min(1).max(100), before: text, after: text,
  reason: text.min(1), evidenceIds: z.array(z.string()).max(20), requirementIds: z.array(z.string()).max(20),
});
export type Proposal = z.infer<typeof ProposalSchema>;
export const AnalysisSchema = z.object({
  company: text, role: text, requirements: z.array(RequirementSchema).max(45),
  proposals: z.array(ProposalSchema).max(24), eligibilityWarnings: z.array(text).max(10),
});
export type Analysis = z.infer<typeof AnalysisSchema>;
export type Decision = 'approve' | 'reject' | 'pending';
export interface Review { master: Master; facts: Fact[]; job: JobInput; analysis: Analysis; decisions: Record<string,Decision>; omitted: string[] }
export interface Layout { fontSize: number; margin: number; sectionGap: number; lineGap: number; paper: 'A4'|'LETTER' }
export const DEFAULT_LAYOUT: Layout = { fontSize: 10.5, margin: 36, sectionGap: 7, lineGap: 2, paper:'A4' };
export interface RequirementMatch { requirement: Requirement; matched: boolean }
export interface MatchResult { score: number | null; matches: RequirementMatch[] }
export interface Check { label: string; pass: boolean; detail: string }
export interface PdfResult { blob: Blob; layout: Layout; checks: Check[]; pageCount: number; valid: boolean }
export interface Version {
  id: string; created: string; original: Master; facts: Fact[]; job: JobInput; company: string; role: string;
  resume: Resume; proposals: Proposal[]; decisions: Record<string,Decision>; pdf: Blob; layout: Layout;
  before: MatchResult; after: MatchResult; checks: Check[];
}
export const id = () => crypto.randomUUID();
export function withIds(draft: ResumeDraft): Resume {
  return { ...draft, sections: draft.sections.map(section => ({ ...section, id: id(), entries: section.entries.map(entry => ({ ...entry, id: id(), lines: entry.lines.map(line => ({ ...line, id: id() })) })) })) };
}
export function blankResume(): Resume { return withIds({ name: '', headline: '', contacts: [], sections: [{ heading:'Experience', entries: [] }, { heading:'Projects', entries: [] }, { heading:'Technical Skills', entries: [] }, { heading:'Education', entries: [] }] }); }
export function resumeText(resume: Resume): string[] {
  return [resume.name, resume.headline, ...resume.contacts, ...resume.sections.flatMap(s => [s.heading, ...s.entries.flatMap(e => [e.title,e.subtitle,e.detail,...e.lines.map(l => l.text)])])].filter(Boolean);
}
export function resumeEvidence(resume: Resume, facts: Fact[]): Map<string,string> {
  return new Map([...resume.sections.flatMap(s=>s.entries.flatMap(e=>[{id:e.id,text:[e.title,e.subtitle,e.detail].filter(Boolean).join(' | ')},...e.lines])),...facts].map(f=>[f.id,f.text]));
}
export const newEntry = (): Entry => ({ id:id(), title:'', subtitle:'', detail:'', lines:[] });
export const newLine = (): Line => ({ id:id(), text:'', bullet:true });
