import type { Fact, Master, ProviderSettings, Version } from './model';

const DB = 'resume-maxxing';
const DEFAULT_PROVIDER: ProviderSettings = { provider:'openai', model:'', endpoint:'' };
function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve,reject)=>{
    const req = indexedDB.open(DB,1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('masters', {keyPath:'id'});
      req.result.createObjectStore('versions', {keyPath:'id'});
    };
    req.onsuccess=()=>resolve(req.result); req.onerror=()=>reject(req.error);
  });
}
async function transact<T>(store: string, mode: IDBTransactionMode, work: (s: IDBObjectStore)=>IDBRequest<T>): Promise<T> {
  const db=await openDb();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(store,mode); const req=work(tx.objectStore(store));
    tx.oncomplete=()=>{ db.close(); resolve(req.result); };
    tx.onerror=()=>{ db.close(); reject(tx.error || req.error); };
    tx.onabort=()=>{ db.close(); reject(tx.error || new Error('Storage write aborted')); };
  });
}
export async function getMaster(): Promise<Master|undefined> {
  const { masterId }=await chrome.storage.local.get('masterId');
  return typeof masterId==='string' ? transact('masters','readonly',s=>s.get(masterId)) : undefined;
}
export async function saveMaster(master: Master): Promise<void> {
  await transact('masters','readwrite',s=>s.put(master));
  await chrome.storage.local.set({masterId:master.id});
}
export async function getFacts(): Promise<Fact[]> { const result=await chrome.storage.local.get('facts'); return Array.isArray(result.facts)?result.facts.filter((f):f is Fact=>!!f&&typeof f.id==='string'&&typeof f.text==='string'):[]; }
export async function saveFacts(facts: Fact[]) { await chrome.storage.local.set({facts}); }
export async function getProvider(): Promise<ProviderSettings> {
  const result=await chrome.storage.local.get('provider'); return {...DEFAULT_PROVIDER,...(result.provider&&typeof result.provider==='object'?result.provider as Partial<ProviderSettings>:{})};
}
export async function saveProvider(provider: ProviderSettings, key: string) {
  await chrome.storage.local.set({provider});
  await chrome.storage.session.set({apiKey:key});
}
export async function getKey(): Promise<string> { const result=await chrome.storage.session.get('apiKey'); return typeof result.apiKey==='string'?result.apiKey:''; }
export async function saveVersion(version: Version) { await transact('versions','readwrite',s=>s.put(version)); }
export async function listVersions(): Promise<Version[]> { return (await transact<Version[]>('versions','readonly',s=>s.getAll())).sort((a,b)=>b.created.localeCompare(a.created)); }
export async function deleteVersion(id: string) { await transact('versions','readwrite',s=>s.delete(id)); }
export function download(blob: Blob, name: string) {
  const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(url),30_000);
}
export function safeFilename(value:string) { return value.replace(/[^a-zA-Z0-9]+/g,'_').replace(/^_+|_+$/g,'').slice(0,100)||'Resume'; }
