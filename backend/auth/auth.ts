import express, { NextFunction, Request, Response } from 'express';
import { connectAuthDatabase, getSupabaseClient, type ProfileRecord, type UserRole } from '../supabase';
import { accountCreationRateLimit } from '../security';

export type { UserRole } from '../supabase';
export type UserStatus = 'active' | 'awaiting_approval' | 'rejected';

type ActiveRole = Exclude<UserRole, 'pending'>;

interface AuthenticatedUser {
  id: string;
  sub: string;
  email: string;
  role: UserRole;
  aal: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

function publicUser(profile: ProfileRecord) {
  return {
    id: profile.id,
    name: profile.name,
    email: profile.email,
    role: profile.role,
    twoFactorEnabled: profile.mfa_enabled,
    status: profile.status,
    createdAt: profile.created_at,
  };
}

function validatePassword(password: unknown): password is string {
  return typeof password === 'string' && password.length >= 8 && password.length <= 128;
}

function validIdentity(value: { name?: unknown; email?: unknown }): value is { name: string; email: string } {
  return typeof value.name === 'string' && value.name.trim().length > 0 && value.name.trim().length <= 120
    && typeof value.email === 'string' && value.email.length <= 254
    && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email.trim());
}

function asSingleString(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && value.length > 0 && typeof value[0] === 'string') return value[0];
  return undefined;
}

function isUniqueViolation(error: unknown) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === '23505';
}

async function findUserById(id: string) {
  const { data, error } = await getSupabaseClient().from('profiles').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

async function findUserByEmail(email: string) {
  const { data, error } = await getSupabaseClient().from('profiles')
    .select('*')
    .eq('email', email.trim().toLowerCase())
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function createUser(values: {
  name: string;
  email: string;
  password?: string;  // optional — omit to send a Supabase invite instead
  role: UserRole;
  status?: UserStatus;
}) {
  const supabase = getSupabaseClient();
  const email = values.email.trim().toLowerCase();

  // When no password is supplied (admin-created accounts), send a Supabase
  // invite so the user sets their own password via the emailed link.
  // When a password IS supplied (seed/provision scripts), set it directly.
  const { data, error } = values.password
    ? await supabase.auth.admin.createUser({
        email,
        password: values.password,
        email_confirm: true,
        user_metadata: { name: values.name.trim() },
      })
    : await supabase.auth.admin.inviteUserByEmail(email, {
        data: { name: values.name.trim() },
      });
  if (error) throw error;
  if (!data.user) throw new Error('Supabase Auth did not return the created user');

  const { data: profile, error: profileError } = await supabase.from('profiles').upsert({
    id: data.user.id,
    email,
    name: values.name.trim(),
    role: values.role,
    status: values.status ?? 'active',
    mfa_enabled: false,
  }).select('*').single();
  if (profileError) {
    const { error: cleanupError } = await supabase.auth.admin.deleteUser(data.user.id);
    if (cleanupError) console.error('Failed to remove Auth user after profile creation failed:', cleanupError);
    throw profileError;
  }
  return profile;
}

export async function recordPrivilegedActivity(user: { email: string; role: UserRole }, action: string) {
  if (!['owner', 'admin', 'sales', 'customer'].includes(user.role)) return;
  const { error } = await getSupabaseClient().from('activities').insert({
    user: user.email,
    role: user.role as ActiveRole,
    action: action.slice(0, 500),
  });
  if (error) throw error;
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authorization = req.header('authorization');
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : undefined;
  if (!token) return res.status(401).json({ error: 'Authentication required' });

  try {
    await connectAuthDatabase();
    const supabase = getSupabaseClient();
    const [{ data: authData, error: authError }, { data: claimsData, error: claimsError }] = await Promise.all([
      supabase.auth.getUser(token),
      supabase.auth.getClaims(token),
    ]);
    if (authError || claimsError || !authData.user || !claimsData || !claimsData.claims) {
      return res.status(401).json({ error: 'Invalid or expired Supabase session' });
    }

    const profile = await findUserById(authData.user.id);
    if (!profile || profile.status !== 'active' || profile.role === 'pending') {
      return res.status(403).json({ error: 'This account is not active' });
    }
    const aal = typeof claimsData.claims.aal === 'string' ? claimsData.claims.aal : 'aal1';
    const authenticatedUser: AuthenticatedUser = {
      id: profile.id,
      sub: profile.id,
      email: profile.email,
      role: profile.role,
      aal,
    };
    (req as AuthenticatedRequest).user = authenticatedUser;

    const isCurrentUserEndpoint = req.method === 'GET' && req.baseUrl === '/api/auth' && req.path === '/me';
    if (profile.mfa_enabled && aal !== 'aal2' && !isCurrentUserEndpoint) {
      return res.status(403).json({ error: 'Complete multi-factor authentication to continue', code: 'mfa_required' });
    }

    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      void recordPrivilegedActivity(profile, `${req.method} ${req.originalUrl}`)
        .catch(error => console.error('Activity audit error:', error));
    }
    return next();
  } catch (error) {
    console.error('Supabase authentication error:', error);
    return res.status(503).json({ error: 'Authentication service is unavailable' });
  }
}

export function requireRole(role: ActiveRole) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = (req as AuthenticatedRequest).user;
    if (!user || user.role !== role) return res.status(403).json({ error: 'Insufficient permissions' });
    return next();
  };
}

export function requireAnyRole(...roles: ActiveRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = (req as AuthenticatedRequest).user;
    if (!user || user.role === 'pending' || !roles.includes(user.role as ActiveRole)) {
      return res.status(403).json({ error: 'Your role cannot perform this action' });
    }
    return next();
  };
}

export const requireAdminAccess = requireRole('admin');
export const requireSystemAdmin = requireRole('admin');
export const authRouter = express.Router();
export const pendingAccountsRouter = express.Router();

authRouter.get('/me', requireAuth, async (req, res) => {
  try {
    const actor = (req as AuthenticatedRequest).user;
    if (!actor) return res.status(401).json({ error: 'Authentication required' });
    const profile = await findUserById(actor.sub);
    if (!profile) return res.status(404).json({ error: 'User profile not found' });
    return res.json({ user: publicUser(profile), requiresMfa: profile.mfa_enabled && actor.aal !== 'aal2' });
  } catch (error) {
    console.error('Current profile lookup error:', error);
    return res.status(503).json({ error: 'Authentication service is unavailable' });
  }
});

authRouter.put('/mfa-status', requireAuth, async (req, res) => {
  try {
    const actor = (req as AuthenticatedRequest).user;
    const enabled = req.body?.enabled;
    if (!actor || typeof enabled !== 'boolean') {
      return res.status(400).json({ error: 'An enabled boolean is required' });
    }
    if (actor.aal !== 'aal2') {
      return res.status(403).json({ error: 'Verify a TOTP code before changing MFA settings' });
    }
    const { data, error } = await getSupabaseClient().from('profiles')
      .update({ mfa_enabled: enabled })
      .eq('id', actor.id)
      .select('*')
      .single();
    if (error) throw error;
    return res.json({ user: publicUser(data) });
  } catch (error) {
    console.error('MFA status update error:', error);
    return res.status(503).json({ error: 'Could not update MFA settings' });
  }
});

authRouter.post('/request-sales-account', accountCreationRateLimit, registerSalesAccount);

export async function registerSalesAccount(req: Request, res: Response) {
  try {
    await connectAuthDatabase();
    const { name, email, password } = (req.body || {}) as { name?: string; email?: string; password?: string };
    const identity = { name, email };
    if (!validIdentity(identity) || !validatePassword(password)) {
      return res.status(400).json({ error: 'Name, email, and a password of 8 to 128 characters are required' });
    }
    const normalizedEmail = identity.email.trim().toLowerCase();
    if (await findUserByEmail(normalizedEmail)) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }
    const user = await createUser({
      name: identity.name.trim(),
      email: normalizedEmail,
      password,
      role: 'pending',
      status: 'awaiting_approval',
    });
    return res.status(201).json({
      message: 'Sales account request submitted for approval',
      email: normalizedEmail,
      user: publicUser(user),
    });
  } catch (error) {
    if (isUniqueViolation(error)) return res.status(409).json({ error: 'An account with this email already exists' });
    console.error('Sales account request error:', error);
    return res.status(503).json({ error: 'Authentication service is unavailable' });
  }
}

export async function registerOwnerAccount(req: Request, res: Response) {
  try {
    await connectAuthDatabase();
    const actor = (req as AuthenticatedRequest).user;
    const { name, email, password, role = 'sales' } = (req.body || {}) as {
      name?: string;
      email?: string;
      password?: string;
      role?: 'sales' | 'customer';
    };
    const identity = { name, email };
    // No password field — admin supplies name, email and role only.
    // Supabase sends the new user an invite email so they set their own password.
    if (!validIdentity(identity) || (role !== 'sales' && role !== 'customer')) {
      return res.status(400).json({ error: 'Name, email and role are required' });
    }
    if (actor?.role === 'owner' && role !== 'sales') {
      return res.status(403).json({ error: 'Owner accounts may invite sales staff only' });
    }
    const normalizedEmail = identity.email.trim().toLowerCase();
    if (await findUserByEmail(normalizedEmail)) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }
    // No password passed — createUser uses inviteUserByEmail instead.
    const user = await createUser({ name: identity.name.trim(), email: normalizedEmail, role });
    if (actor) await recordPrivilegedActivity(actor, `invited ${role} account ${normalizedEmail}`);
    return res.status(201).json({
      message: `Invite sent to ${normalizedEmail}. They will receive an email to set their own password.`,
      user: publicUser(user),
    });
  } catch (error) {
    if (isUniqueViolation(error)) return res.status(409).json({ error: 'An account with this email already exists' });
    console.error('Account creation error:', error);
    return res.status(503).json({ error: 'Authentication service is unavailable' });
  }
}

export async function registerOwnerBootstrap(req: Request, res: Response) {
  const setupSecret = process.env.OWNER_SETUP_SECRET;
  if (!setupSecret) {
    console.error('Owner bootstrap error: OWNER_SETUP_SECRET is not configured');
    return res.status(503).json({ error: 'Owner setup is not currently available' });
  }
  const providedSecret = req.header('x-owner-setup-secret') || (req.body as { setupSecret?: string })?.setupSecret;
  if (providedSecret !== setupSecret) return res.status(403).json({ error: 'Invalid or missing setup secret' });

  try {
    await connectAuthDatabase();
    const { name, email, password } = (req.body || {}) as { name?: string; email?: string; password?: string };
    const identity = { name, email };
    if (!validIdentity(identity) || !validatePassword(password)) {
      return res.status(400).json({ error: 'Name, email, and a password of 8 to 128 characters are required' });
    }
    const { data: existingOwner, error: ownerError } = await getSupabaseClient().from('profiles')
      .select('id')
      .eq('role', 'owner')
      .maybeSingle();
    if (ownerError) throw ownerError;
    if (existingOwner) return res.status(409).json({ error: 'An owner account already exists. Please sign in.' });

    const normalizedEmail = identity.email.trim().toLowerCase();
    if (await findUserByEmail(normalizedEmail)) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }
    const user = await createUser({ name: identity.name.trim(), email: normalizedEmail, password, role: 'owner' });
    return res.status(201).json({ message: 'Owner account created successfully. You can now sign in.', user: publicUser(user) });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return res.status(409).json({ error: 'An owner account or email already exists' });
    }
    console.error('Owner bootstrap error:', error);
    return res.status(503).json({ error: 'Authentication service is unavailable' });
  }
}

authRouter.post('/owner/register', accountCreationRateLimit, registerOwnerBootstrap);

async function listPendingUsers() {
  const { data, error } = await getSupabaseClient().from('profiles')
    .select('*')
    .eq('role', 'pending')
    .eq('status', 'awaiting_approval')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

async function approvePendingUser(id: string, role: 'admin' | 'sales') {
  const { data, error } = await getSupabaseClient().from('profiles')
    .update({ role, status: 'active' })
    .eq('id', id)
    .eq('role', 'pending')
    .select('*')
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function deletePendingUser(id: string) {
  const { data, error } = await getSupabaseClient().from('profiles')
    .select('id')
    .eq('id', id)
    .eq('role', 'pending')
    .maybeSingle();
  if (error) throw error;
  if (!data) return false;
  const { error: deleteError } = await getSupabaseClient().auth.admin.deleteUser(data.id);
  if (deleteError) throw deleteError;
  return true;
}

authRouter.get('/pending-accounts', requireAuth, requireAnyRole('admin', 'owner'), async (_req, res) => {
  try {
    await connectAuthDatabase();
    return res.json({ accounts: (await listPendingUsers()).map(publicUser) });
  } catch (error) {
    console.error('Pending account query error:', error);
    return res.status(503).json({ error: 'Authentication service is unavailable' });
  }
});

authRouter.put('/pending-accounts/:id/approve', requireAuth, requireAnyRole('admin', 'owner'), async (req, res) => {
  try {
    await connectAuthDatabase();
    const role = asSingleString(req.body?.role);
    const userId = asSingleString(req.params.id);
    if (role !== 'admin' && role !== 'sales') return res.status(400).json({ error: 'Approved role must be admin or sales' });
    if (!userId) return res.status(400).json({ error: 'Pending account ID is required' });
    const actor = (req as AuthenticatedRequest).user;
    if (actor?.role === 'owner' && role !== 'sales') {
      return res.status(403).json({ error: 'Owner accounts may only approve sales-person accounts' });
    }
    const user = await approvePendingUser(userId, role);
    if (!user) return res.status(404).json({ error: 'Pending account not found' });
    if (actor) await recordPrivilegedActivity(actor, `approved ${user.email} as ${role}`);
    return res.json({ message: 'Account approved', user: publicUser(user) });
  } catch (error) {
    console.error('Pending account approval error:', error);
    return res.status(503).json({ error: 'Authentication service is unavailable' });
  }
});

authRouter.delete('/pending-accounts/:id', requireAuth, requireAnyRole('admin', 'owner'), async (req, res) => {
  try {
    await connectAuthDatabase();
    const userId = asSingleString(req.params.id);
    if (!userId) return res.status(400).json({ error: 'Pending account ID is required' });
    if (!await deletePendingUser(userId)) return res.status(404).json({ error: 'Pending account not found' });
    const actor = (req as AuthenticatedRequest).user;
    if (actor) await recordPrivilegedActivity(actor, `rejected pending account ${userId}`);
    return res.json({ message: 'Account request rejected' });
  } catch (error) {
    console.error('Pending account rejection error:', error);
    return res.status(503).json({ error: 'Authentication service is unavailable' });
  }
});

pendingAccountsRouter.get('/pending', requireAuth, requireAnyRole('admin', 'owner'), async (_req, res) => {
  try {
    await connectAuthDatabase();
    return res.json((await listPendingUsers()).map(publicUser));
  } catch (error) {
    console.error('Pending account query error:', error);
    return res.status(503).json({ error: 'Authentication service is unavailable' });
  }
});

pendingAccountsRouter.patch('/:id/approve', requireAuth, requireAnyRole('admin', 'owner'), async (req, res) => {
  try {
    await connectAuthDatabase();
    const role = asSingleString(req.body?.role);
    const userId = asSingleString(req.params.id);
    if (role !== 'admin' && role !== 'sales') return res.status(400).json({ error: 'Approved role must be admin or sales' });
    if (!userId) return res.status(400).json({ error: 'Pending account ID is required' });
    const actor = (req as AuthenticatedRequest).user;
    if (actor?.role === 'owner' && role !== 'sales') {
      return res.status(403).json({ error: 'Owner accounts may only approve sales staff' });
    }
    if (actor?.role === 'owner' && role !== 'sales') {
      return res.status(403).json({ error: 'Owner accounts may only approve sales-person accounts' });
    }
    const user = await approvePendingUser(userId, role);
    if (!user) return res.status(404).json({ error: 'Pending account not found' });
    return res.json({ message: 'Account approved', user: publicUser(user) });
  } catch (error) {
    console.error('Pending account approval error:', error);
    return res.status(503).json({ error: 'Authentication service is unavailable' });
  }
});

pendingAccountsRouter.delete('/:id', requireAuth, requireAnyRole('admin', 'owner'), async (req, res) => {
  try {
    await connectAuthDatabase();
    const userId = asSingleString(req.params.id);
    if (!userId) return res.status(400).json({ error: 'Pending account ID is required' });
    if (!await deletePendingUser(userId)) return res.status(404).json({ error: 'Pending account not found' });
    return res.json({ message: 'Account request rejected' });
  } catch (error) {
    console.error('Pending account rejection error:', error);
    return res.status(503).json({ error: 'Authentication service is unavailable' });
  }
});

authRouter.get('/users', requireAuth, requireAdminAccess, async (_req, res) => {
  try {
    await connectAuthDatabase();
    const { data, error } = await getSupabaseClient().from('profiles')
      .select('*')
      .not('role', 'in', '("owner","pending")')
      .eq('status', 'active')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return res.json(data.map(publicUser));
  } catch (error) {
    console.error('User account query error:', error);
    return res.status(503).json({ error: 'Authentication service is unavailable' });
  }
});

authRouter.delete('/users/:id', requireAuth, requireAdminAccess, async (req, res) => {
  try {
    await connectAuthDatabase();
    const userId = asSingleString(req.params.id);
    if (!userId) return res.status(400).json({ error: 'User ID is required' });
    const target = await findUserById(userId);
    if (!target) return res.status(404).json({ error: 'Account not found' });
    if (target.role === 'owner') {
      return res.status(403).json({ error: 'The owner account cannot be deleted through this endpoint' });
    }
    const { error } = await getSupabaseClient().auth.admin.deleteUser(userId);
    if (error) throw error;
    const actor = (req as AuthenticatedRequest).user;
    if (actor) await recordPrivilegedActivity(actor, `deleted account ${target.email} (role: ${target.role})`);
    return res.json({ message: `Account ${target.email} deleted` });
  } catch (error) {
    console.error('Account deletion error:', error);
    return res.status(503).json({ error: 'Authentication service is unavailable' });
  }
});

async function createProfileForExistingAuthUser(userId: string, email: string, name: string, role: UserRole) {
  const { data, error } = await getSupabaseClient().from('profiles').upsert({
    id: userId,
    email: email.trim().toLowerCase(),
    name: name.trim(),
    role,
    status: 'active',
    mfa_enabled: false,
  }).select('*').single();
  if (error) throw error;
  return data;
}

export async function provisionAccount(name: string, email: string, password: string, role: Exclude<UserRole, 'customer' | 'pending'>) {
  await connectAuthDatabase();
  if (!name.trim() || !email.trim() || !validatePassword(password)) {
    throw new Error('Name, email, and a password of 8 to 128 characters are required');
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (await findUserByEmail(normalizedEmail)) throw new Error('An account with this email already exists');
  const profile = await createUser({ name: name.trim(), email: normalizedEmail, password, role });
  return publicUser(profile);
}

export async function seedSystemAdmin(email: string, password: string) {
  await connectAuthDatabase();
  if (!email.trim() || !validatePassword(password)) {
    throw new Error('SYSTEM_ADMIN_EMAIL and a password of 8 to 128 characters are required');
  }
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await findUserByEmail(normalizedEmail);
  if (existing?.role === 'owner') throw new Error('The system admin email belongs to the owner account');
  if (existing) {
    const { error } = await getSupabaseClient().auth.admin.updateUserById(existing.id, { password });
    if (error) throw error;
    const { error: profileError } = await getSupabaseClient().from('profiles')
      .update({ role: 'admin', status: 'active' })
      .eq('id', existing.id);
    if (profileError) throw profileError;
    console.log(`System admin provisioned: ${normalizedEmail}`);
    return;
  }
  const profile = await createUser({
    name: 'System Administrator',
    email: normalizedEmail,
    password,
    role: 'admin',
  });
  console.log(`System admin provisioned: ${profile.email}`);
}

export async function reassignRole(email: string, role: Exclude<UserRole, 'pending'>) {
  await connectAuthDatabase();
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await findUserByEmail(normalizedEmail);
  if (!existing) throw new Error(`No account found with email ${normalizedEmail}`);
  const { data, error } = await getSupabaseClient().from('profiles')
    .update({ role, status: 'active' })
    .eq('id', existing.id)
    .select('*')
    .single();
  if (error) throw error;
  return publicUser(data);
}

export const authorizeRole = requireRole;
export const authorizeAnyRole = requireAnyRole;
