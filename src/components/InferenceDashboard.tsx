import { useEffect, useRef, useState } from 'react';
import { getApiBaseUrl } from '../api/client';
import AIInference from './AIInference';

const operations = {
  llm: ['Chat', 'chat/completions'],
  embedding: ['Embeddings', 'embeddings'],
  ocr: ['Read document', 'ocr'],
  tts: ['Generate speech', 'audio/speech'],
} as const;

type Family = keyof typeof operations;
type Model = { id: string; loaded: boolean; capabilities: { family: string; voices: string[]; languages: string[] } };
const field = 'block mt-1 w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 p-2';
const button = 'rounded-lg bg-blue-600 px-4 py-2 text-white disabled:opacity-50';

function readDocument(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the document.'));
    reader.readAsDataURL(file);
  });
}

function NodeInference() {
  const [base] = useState(getApiBaseUrl);
  const [key, setKey] = useState('');
  const [models, setModels] = useState<Model[]>([]);
  const [connected, setConnected] = useState(false);
  const [id, setId] = useState('');
  const [input, setInput] = useState('');
  const [voice, setVoice] = useState('');
  const [language, setLanguage] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [output, setOutput] = useState('');
  const [audio, setAudio] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => () => { if (audio) URL.revokeObjectURL(audio); }, [audio]);
  const model = models.find(m => m.id === id);
  const family = model?.capabilities.family as Family | undefined;
  const operation = family && Object.hasOwn(operations, family) ? operations[family] : undefined;

  function clearResult() { setOutput(''); setAudio(''); setError(''); }
  async function request(discover: boolean) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    clearResult();
    setBusy(true);
    try {
      let body: Record<string, unknown> | undefined;
      if (!discover) {
        if (!operation || !model?.loaded) throw new Error('Select a loaded model.');
        body = { model: id };
        if (family === 'ocr' && file) Object.assign(body, { data_base64: await readDocument(file), mime_type: file.type, ...(language && { language }) });
        else if (family === 'llm') body.messages = [{ role: 'user', content: input }];
        else Object.assign(body, { input }, family === 'tts' && { response_format: 'wav', ...(voice && { voice }), ...(language && { language }) });
      }
      const response = await fetch(base + '/v1/' + (discover ? 'models' : operation![1]), {
        method: discover ? 'GET' : 'POST', signal: controller.signal, redirect: 'error',
        headers: { ...(key.trim() && { Authorization: 'Bearer ' + key.trim() }), ...(body && { 'Content-Type': 'application/json' }) },
        body: body && JSON.stringify(body),
      });
      if (!response.ok) {
        const detail = await response.json().catch(() => null);
        throw new Error(detail?.error?.message || 'Node returned HTTP ' + response.status);
      }
      if (family === 'tts' && !discover) {
        if (!response.headers.get('content-type')?.startsWith('audio/')) throw new Error('Expected audio from the node.');
        const blob = await response.blob();
        if (!controller.signal.aborted) setAudio(URL.createObjectURL(blob));
      } else {
        const data = await response.json();
        if (discover) {
          if (!Array.isArray(data.data) || !data.data.every((m: Model) => m && typeof m.id === 'string' && m.capabilities?.family)) throw new Error('Invalid model catalog.');
          const catalog: Model[] = data.data;
          setModels(catalog);
          setId(catalog.find(m => m.loaded && Object.hasOwn(operations, m.capabilities.family))?.id || catalog[0]?.id || '');
          setConnected(true); setVoice(''); setLanguage(''); setFile(null);
        } else {
          setOutput((family === 'llm' ? data.choices?.[0]?.message?.content : family === 'ocr' ? data.text : undefined) ?? JSON.stringify(data, null, 2));
        }
      }
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Request failed.');
      if (discover) { setModels([]); setConnected(false); setId(''); }
    } finally { active.current = null; setBusy(false); }
  }

  return <section className="max-w-4xl mx-auto p-5 space-y-5 text-gray-900 dark:text-gray-100">
    <h1 className="text-3xl font-bold">Node inference</h1>
    <form className="rounded-xl border p-5 space-y-3 dark:border-gray-700" onSubmit={e => { e.preventDefault(); void request(true); }}>
      <p className="text-sm break-all">Node endpoint · {base}</p>
      <label className="block">API key<input type="password" autoComplete="off" disabled={busy} className={field} value={key} onChange={e => { setKey(e.target.value); setConnected(false); setModels([]); setId(''); clearResult(); }} /></label>
      <button disabled={busy} className={button}>{connected ? 'Refresh models' : 'Load models'}</button>
    </form>
    {connected && !models.length && <p role="status">This node has no registered models.</p>}
    {model && <fieldset disabled={busy} className="rounded-xl border p-5 space-y-4 dark:border-gray-700">
      <label className="block">Model<select className={field} value={id} onChange={e => { setId(e.target.value); setFile(null); setVoice(''); setLanguage(''); clearResult(); }}>
        {models.map(m => <option key={m.id} value={m.id}>{m.id} · {m.loaded ? 'Loaded' : 'Unloaded'}</option>)}
      </select></label>
      {operation && model.loaded ? <>
        {family === 'ocr' ? <label className="block">Image or PDF<input className={field} type="file" accept="image/*,application/pdf" onChange={e => setFile(e.target.files?.[0] ?? null)} /></label>
          : <label className="block">{family === 'llm' ? 'Prompt' : family === 'tts' ? 'Text to speak' : 'Text to embed'}<textarea rows={4} className={field} value={input} onChange={e => setInput(e.target.value)} /></label>}
        {family === 'tts' && <label className="block">Voice<select className={field} value={voice} onChange={e => setVoice(e.target.value)}>
          <option value="">Model default</option>{model.capabilities.voices.map(v => <option key={v}>{v}</option>)}</select></label>}
        {(family === 'tts' || family === 'ocr') && <label className="block">Language<select className={field} value={language} onChange={e => setLanguage(e.target.value)}>
          <option value="">Model default</option>{model.capabilities.languages.map(l => <option key={l}>{l}</option>)}</select></label>}
        <button className={button} disabled={family === 'ocr' ? !file : !input.trim()} onClick={() => void request(false)}>{operation[0]}</button>
      </> : <p>{model.loaded ? 'This model family has no interactive endpoint.' : 'Load this model on the node to run inference.'}</p>}
    </fieldset>}
    {busy && <p role="status">Waiting for node response…</p>}
    {error && <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>}
    {(output || audio) && <section aria-label="Inference result" className="rounded-xl border p-5 dark:border-gray-700"><h2 className="font-semibold mb-3">Result</h2>
      {audio ? <audio controls src={audio} /> : <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words">{output}</pre>}</section>}
  </section>;
}

export default function InferenceDashboard() {
  const [legacy, setLegacy] = useState(false);
  return <><nav aria-label="Inference mode" className="flex justify-center gap-2 p-3">
    {['Node inference', 'File jobs'].map((label, i) => <button key={label} aria-pressed={legacy === Boolean(i)} className={'rounded-lg px-4 py-2 ' + (legacy === Boolean(i) ? 'bg-blue-600 text-white' : 'text-gray-700 dark:text-gray-200')} onClick={() => setLegacy(Boolean(i))}>{label}</button>)}
  </nav>{legacy ? <AIInference /> : <NodeInference />}</>;
}
