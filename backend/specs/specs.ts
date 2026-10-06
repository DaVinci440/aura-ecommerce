import express, { Request } from 'express';
import { AuthenticatedRequest, requireAuth, requireRole } from '../auth/auth';
import { connectAuthDatabase, getSupabaseClient } from '../supabase';

type SpecKind = 'specification' | 'wireframe' | 'documentation';

interface SpecRecord {
  id: string;
  title: string;
  url: string;
  description: string | null;
  kind: SpecKind;
  created_at: string;
  updated_at: string;
  created_by: string;
}

const adminOnly = [requireAuth, requireRole('admin')];

function serialize(spec: SpecRecord) {
  return {
    id: spec.id,
    title: spec.title,
    url: spec.url,
    description: spec.description,
    kind: spec.kind,
    createdAt: spec.created_at,
    updatedAt: spec.updated_at,
    createdBy: spec.created_by,
  };
}

function isSpecKind(value: unknown): value is SpecKind {
  return value === 'specification' || value === 'wireframe' || value === 'documentation';
}
function isHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 2000) return false;
  try { return new URL(value).protocol === 'https:'; } catch { return false; }
}

export const specsRouter = express.Router();

specsRouter.get('/', ...adminOnly, async (_req, res) => {
  try {
    await connectAuthDatabase();
    const { data, error } = await getSupabaseClient().from('specs').select('*').order('updated_at', { ascending: false });
    if (error) throw error;
    return res.json(data.map(serialize));
  } catch (error) {
    console.error('Specs database error:', error);
    return res.status(503).json({ error: 'Specs database is unavailable' });
  }
});

specsRouter.post('/', ...adminOnly, async (req: Request, res) => {
  try {
    await connectAuthDatabase();
    const { title, url, description, kind = 'specification' } = req.body || {};
    const actor = (req as AuthenticatedRequest).user;
    if (typeof title !== 'string' || !title.trim() || title.trim().length > 200 || !isHttpsUrl(url) || (description != null && (typeof description !== 'string' || description.length > 1000)) || !isSpecKind(kind)) {
      return res.status(400).json({ error: 'Title, URL, and a valid kind are required' });
    }
    const { data, error } = await getSupabaseClient().from('specs').insert({
      title: title.trim(),
      url: url.trim(),
      description: description?.trim() || null,
      kind,
      created_by: actor?.email || 'system-admin',
    }).select('*').single();
    if (error) throw error;
    return res.status(201).json(serialize(data));
  } catch (error) {
    console.error('Specs creation error:', error);
    return res.status(503).json({ error: 'Specs database is unavailable' });
  }
});

specsRouter.put('/:id', ...adminOnly, async (req, res) => {
  try {
    await connectAuthDatabase();
    const { title, url, description, kind } = req.body || {};
    const specId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(specId)) return res.status(400).json({ error: 'Invalid specification ID' });
    if (kind !== undefined && !isSpecKind(kind)) {
      return res.status(400).json({ error: 'A valid kind is required' });
    }
    if (title !== undefined && (typeof title !== 'string' || !title.trim() || title.trim().length > 200)) return res.status(400).json({ error: 'Invalid title' });
    if (url !== undefined && !isHttpsUrl(url)) return res.status(400).json({ error: 'URL must use HTTPS' });
    if (description !== undefined && (typeof description !== 'string' || description.length > 1000)) return res.status(400).json({ error: 'Invalid description' });
    const updates = {
      ...(typeof title === 'string' ? { title: title.trim() } : {}),
      ...(typeof url === 'string' ? { url: url.trim() } : {}),
      ...(typeof description === 'string' ? { description: description.trim() || null } : {}),
      ...(kind !== undefined ? { kind } : {}),
      updated_at: new Date().toISOString(),
    };
    const { data, error } = await getSupabaseClient().from('specs')
      .update(updates)
      .eq('id', specId)
      .select('*')
      .maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Specification not found' });
    return res.json(serialize(data));
  } catch (error) {
    console.error('Specs update error:', error);
    return res.status(503).json({ error: 'Specs database is unavailable' });
  }
});

specsRouter.delete('/:id', ...adminOnly, async (req, res) => {
  try {
    await connectAuthDatabase();
    const { data, error } = await getSupabaseClient().from('specs')
      .delete()
      .eq('id', req.params.id)
      .select('id')
      .maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Specification not found' });
    return res.json({ message: 'Specification deleted' });
  } catch (error) {
    console.error('Specs deletion error:', error);
    return res.status(503).json({ error: 'Specs database is unavailable' });
  }
});
