import React, { useEffect, useState } from 'react';
import { BookOpen, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

type SpecKind = 'specification' | 'wireframe' | 'documentation';
interface Spec { id: string; title: string; url: string; description?: string; kind: SpecKind; createdAt: string; }

export const SystemAdminSpecsPanel: React.FC = () => {
  const { currentUser, token, showNotification } = useStore();
  const [specs, setSpecs] = useState<Spec[]>([]);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [kind, setKind] = useState<SpecKind>('specification');
  const [editingId, setEditingId] = useState<string | null>(null);

  const loadSpecs = async () => {
    if (!token || currentUser?.role !== 'admin') return;
    const response = await fetch('/api/specs', { headers: { Authorization: `Bearer ${token}` } });
    if (response.ok) setSpecs(await response.json());
  };
  useEffect(() => { void loadSpecs(); }, [token, currentUser?.role]);

  if (currentUser?.role !== 'admin') return null;

  const resetForm = () => { setTitle(''); setUrl(''); setDescription(''); setKind('specification'); setEditingId(null); };
  const saveSpec = async (event: React.FormEvent) => {
    event.preventDefault();
    const response = await fetch(editingId ? `/api/specs/${editingId}` : '/api/specs', { method: editingId ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ title, url, description, kind }) });
    if (!response.ok) { showNotification('Unable to save specification.', 'error'); return; }
    resetForm(); await loadSpecs(); showNotification(editingId ? 'Specification updated.' : 'Specification uploaded.', 'success');
  };
  const editSpec = (spec: Spec) => { setEditingId(spec.id); setTitle(spec.title); setUrl(spec.url); setDescription(spec.description || ''); setKind(spec.kind); };
  const deleteSpec = async (id: string) => {
    const response = await fetch(`/api/specs/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) { showNotification('Unable to delete specification.', 'error'); return; }
    setSpecs(current => current.filter(spec => spec.id !== id)); showNotification('Specification deleted.', 'info');
  };

  return <section className="mb-8 bg-white border border-indigo-200 rounded-2xl shadow-sm overflow-hidden">
    <div className="p-5 bg-indigo-50 border-b border-indigo-100 flex items-center gap-3"><BookOpen className="w-5 h-5 text-indigo-700" /><div><h2 className="font-serif font-bold text-lg text-indigo-950">Specs &amp; Wireframe Hub</h2><p className="text-xs text-indigo-800 mt-1">System Admin only. Manage specifications, wireframes, and documentation.</p></div></div>
    <form onSubmit={saveSpec} className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 items-end"><label className="text-xs font-semibold text-slate-700">Title<input required value={title} onChange={event => setTitle(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal" /></label><label className="text-xs font-semibold text-slate-700">File or URL<input required type="text" value={url} onChange={event => setUrl(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal" /></label><label className="text-xs font-semibold text-slate-700">Description<input value={description} onChange={event => setDescription(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal" /></label><label className="text-xs font-semibold text-slate-700">Type<select value={kind} onChange={event => setKind(event.target.value as SpecKind)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"><option value="specification">Specification</option><option value="wireframe">Wireframe</option><option value="documentation">Documentation</option></select></label><button className="rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2.5 text-xs font-semibold flex items-center justify-center gap-2"><Upload className="w-4 h-4" />{editingId ? 'Save Changes' : 'Upload Spec'}</button></form>
    {editingId && <button onClick={resetForm} className="mx-5 mb-3 text-xs text-slate-500 hover:text-slate-900">Cancel edit</button>}
    <div className="border-t border-slate-100 divide-y divide-slate-100">{specs.map(spec => <div key={spec.id} className="p-4 flex items-center justify-between gap-4"><div><a href={spec.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-indigo-700 hover:underline">{spec.title}</a><p className="text-xs text-slate-500">{spec.kind} {spec.description ? `— ${spec.description}` : ''}</p></div><div className="flex gap-2"><button onClick={() => editSpec(spec)} className="p-2 text-slate-600 hover:text-indigo-600" title="Edit specification"><Pencil className="w-4 h-4" /></button><button onClick={() => deleteSpec(spec.id)} className="p-2 text-rose-600 hover:bg-rose-50" title="Delete specification"><Trash2 className="w-4 h-4" /></button></div></div>)}{specs.length === 0 && <p className="p-5 text-sm text-slate-500 flex items-center gap-2"><Plus className="w-4 h-4" />No uploaded specifications yet.</p>}</div>
  </section>;
};




