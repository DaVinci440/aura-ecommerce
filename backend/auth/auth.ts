import { createHash, randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import express, { NextFunction, Request, Response } from 'express';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { authenticator } from 'otplib';
import { connectAuthDatabase, getSupabaseClient, type UserRecord, type UserRole } from '../supabase';

export type { UserRole } from '../supabase';

const resetTokensLifetimeMs = 15 * 60 * 1000;
const resetTokenHash = (token: string) => createHash('sha256').update(token).digest('hex');

export async function recordPrivilegedActivity(user: { email: string; role: UserRole }, action: string) {
  if (!['owner', 'admin', 'sales', 'customer'].includes(user.role)) return;
  const { error } = await getSupabaseClient().from('activities').insert({
    user: user.email,
    role: user.role,
    action: action.slice(0, 500),
  });
  if (error) throw error;
}

function publicUser(user: UserRecord) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    twoFactorEnabled: user.two_factor_enabled,
    status: user.status,
    createdAt: user.created_at,
  };
}

function issueAccessToken(user: UserRecord) {
  return jwt.sign({ sub: user.id, email: user.email, role: user.role }, getJwtSecret(), { expiresIn: '1h' });
}

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret && process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET is required in production');
  }
  return secret || 'local-development-only-change-me';
}

function validatePassword(password: unknown): password is string {
  return typeof password === 'string' && password.length >= 8 && password.length <= 128;
}

function asSingleString(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && value.length > 0 && typeof value[0] === 'string') return value[0];
  return undefined;
}

function isUniqueViolation(error: unknown) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === '23505';
}

function salesEmailForName(name: string) {
  const parts = name.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const emailBase = parts.map(part => part.replace(/[^a-z0-9]/g, '')).filter(Boolean).join('.');
  return `${emailBase || 'staff.member'}@m&s.sales`;
}

async function findUserById(id: string) {
  const { data, error } = await getSupabaseClient().from('users').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

async function findUserByEmail(email: string) {
  const { data, error } = await getSupabaseClient().from('users').select('*').eq('email', email).maybeSingle();
  if (error) throw error;
  return data;
}

async function createUser(values: Pick<UserRecord, 'name' | 'email' | 'password_hash' | 'role'> & Partial<Pick<UserRecord, 'status'>>) {
  const { data, error } = await getSupabaseClient().from('users').insert({
    name: values.name,
    email: values.email,
    password_hash: values.password_hash,
    role: values.role,
    status: values.status ?? 'active',
    two_factor_enabled: false,
    two_factor_secret: null,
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
  if (await findUserByEmail(normalizedEmail)) {
    throw new Error('An account with this email already exists');
  }
  const user = await createUser({
    name: name.trim(),
    email: normalizedEmail,
    password_hash: await bcrypt.hash(password, 12),
    role,
  });
  return publicUser(user);
}

export async function seedSystemAdmin(email: string, password: string) {
  await connectAuthDatabase();
  if (!email.trim() || !validatePassword(password)) {
    throw new Error('SYSTEM_ADMIN_EMAIL and a password of 8 to 128 characters are required');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await findUserByEmail(normalizedEmail);
  if (existingUser?.role === 'owner') {
    throw new Error('The system admin email belongs to the owner account');
  }

  const { data, error } = await getSupabaseClient().from('users').upsert({
    name: existingUser?.name ?? 'System Administrator',
    email: normalizedEmail,
    password_hash: await bcrypt.hash(password, 12),
    role: 'admin',
    status: 'active',
    two_factor_enabled: existingUser?.two_factor_enabled ?? false,
    two_factor_secret: existingUser?.two_factor_secret ?? null,
  }, { onConflict: 'email' }).select('*').single();
  if (error) throw error;
  console.log(`System admin provisioned: ${data.email}`);
}

export async function reassignRole(email: string, role: Exclude<UserRole, 'pending'>) {
  await connectAuthDatabase();
  const normalizedEmail = email.trim().toLowerCase();
  const { data, error } = await getSupabaseClient().from('users')
    .update({ role, status: 'active' })
    .eq('email', normalizedEmail)
    .select('*')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error(`No account found with email ${normalizedEmail}`);
  return publicUser(data);
}

export interface AuthenticatedRequest extends Request {
  user?: { sub: string; email: string; role: UserRole };
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authorization = req.header('authorization');
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : undefined;
  if (!token) return res.status(401).json({ error: 'Authentication required' });

  let payload: JwtPayload & { sub?: string };
  try {
    payload = jwt.verify(token, getJwtSecret()) as JwtPayload & { sub?: string };
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
  if (!payload.sub) return res.status(401).json({ error: 'Invalid or expired token' });

  try {
    await connectAuthDatabase();
    const databaseUser = await findUserById(payload.sub);
    if (!databaseUser || databaseUser.status === 'rejected' || databaseUser.status === 'awaiting_approval' || databaseUser.role === 'pending') {
      return res.status(403).json({ message: 'Forbidden: this account is not active' });
    }
    const authenticatedUser = { sub: databaseUser.id, email: databaseUser.email, role: databaseUser.role };
    (req as AuthenticatedRequest).user = authenticatedUser;

    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      void recordPrivilegedActivity(databaseUser, `${req.method} ${req.originalUrl}`)
        .catch(error => console.error('Activity audit error:', error));
    }
    return next();
  } catch (error) {
    console.error('Authentication database error:', error);
    return res.status(503).json({ error: 'Authentication database is unavailable' });
  }
}

export function requireRole(role: Exclude<UserRole, 'pending'>) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = (req as AuthenticatedRequest).user;
    if (!user || user.role !== role) return res.status(403).json({ error: 'Insufficient permissions' });
    return next();
  };
}

export function requireAnyRole(...roles: Exclude<UserRole, 'pending'>[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = (req as AuthenticatedRequest).user;
    if (!user || user.role === 'pending' || !roles.includes(user.role as Exclude<UserRole, 'pending'>)) {
      return res.status(403).json({ message: 'Forbidden: your role cannot perform this action' });
    }
    return next();
  };
}

export const requireAdminAccess = requireRole('admin');
export const requireSystemAdmin = requireRole('admin');
export const authRouter = express.Router();
export const pendingAccountsRouter = express.Router();

export async function registerCustomer(req: Request, res: Response) {
  try {
    await connectAuthDatabase();
    const { name, email, password } = req.body as { name?: string; email?: string; password?: string };
    if (!name?.trim() || !email?.trim() || !validatePassword(password)) {
      return res.status(400).json({ error: 'Name, email, and a password of 8 to 128 characters are required' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (await findUserByEmail(normalizedEmail)) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }
    const user = await createUser({
      name: name.trim(),
      email: normalizedEmail,
      password_hash: await bcrypt.hash(password, 12),
      role: 'customer',
    });
    return res.status(201).json({ message: 'User registered successfully', user: publicUser(user), token: issueAccessToken(user) });
  } catch (error) {
    if (isUniqueViolation(error)) return res.status(409).json({ error: 'An account with this email already exists' });
    console.error('Registration error:', error);
    return res.status(503).json({ error: 'Authentication database is unavailable' });
  }
}

authRouter.post('/register', registerCustomer);

export async function loginUser(req: Request, res: Response) {
  try {
    await connectAuthDatabase();
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email?.trim() || typeof password !== 'string') return res.status(400).json({ error: 'Email and password are required' });
    const user = await findUserByEmail(email.trim().toLowerCase());
    if (!user || !(await bcrypt.compare(password, user.password_hash))) return res.status(401).json({ error: 'Invalid email or password' });
    const expectedRole = req.baseUrl === '/api/admin' ? ['admin', 'owner'] : req.baseUrl === '/api/sales' ? ['sales'] : req.baseUrl === '/api' ? ['customer'] : null;
    if (expectedRole && !expectedRole.includes(user.role)) return res.status(403).json({ error: 'This account is not authorized for this portal' });
    if (user.status === 'rejected' || user.status === 'awaiting_approval' || user.role === 'pending') {
      return res.status(403).json({ error: user.status === 'rejected' ? 'This account request was rejected' : 'This account is awaiting administrator approval' });
    }
    await recordPrivilegedActivity(user, 'Signed in to the system');

    if (user.two_factor_enabled) {
      const tempToken = jwt.sign({ sub: user.id, purpose: '2fa' }, getJwtSecret(), { expiresIn: '5m' });
      return res.json({ requires2FA: true, tempToken, user: publicUser(user) });
    }
    return res.json({ token: issueAccessToken(user), user: publicUser(user) });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(503).json({ error: 'Authentication database is unavailable' });
  }
}

authRouter.post('/login', loginUser);

authRouter.get('/me', requireAuth, async (req, res) => {
  try {
    const actor = (req as AuthenticatedRequest).user;
    if (!actor) return res.status(401).json({ error: 'Authentication required' });
    const user = await findUserById(actor.sub);
    if (!user) return res.status(404).json({ error: 'User not found' });
    return res.json({ user: publicUser(user) });
  } catch (error) {
    console.error('Current user lookup error:', error);
    return res.status(503).json({ error: 'Authentication database is unavailable' });
  }
});

export const customerLoginRouter = express.Router();
export const adminLoginRouter = express.Router();
export const salesLoginRouter = express.Router();
customerLoginRouter.post('/login', loginUser);
customerLoginRouter.post('/register', registerCustomer);
adminLoginRouter.post('/login', loginUser);
salesLoginRouter.post('/login', loginUser);

authRouter.post('/verify-2fa', async (req, res) => {
  const { tempToken, code } = req.body as { tempToken?: string; code?: string };
  const verificationCode = code || '';
  if (!tempToken || !/^\d{6}$/.test(verificationCode)) return res.status(400).json({ error: 'A temporary token and 6-digit code are required' });
  let payload: JwtPayload & { purpose?: string; sub?: string };
  try {
    payload = jwt.verify(tempToken, getJwtSecret()) as JwtPayload & { purpose?: string; sub?: string };
  } catch {
    return res.status(401).json({ error: 'Invalid or expired 2FA session' });
  }
  if (payload.purpose !== '2fa' || !payload.sub) return res.status(401).json({ error: 'Invalid 2FA session' });

  try {
    await connectAuthDatabase();
    const user = await findUserById(payload.sub);
    if (!user?.two_factor_enabled || !user.two_factor_secret || !authenticator.verify({ token: verificationCode, secret: user.two_factor_secret })) {
      return res.status(401).json({ error: 'Invalid authentication code' });
    }
    return res.json({ token: issueAccessToken(user), user: publicUser(user) });
  } catch (error) {
    console.error('2FA verification error:', error);
    return res.status(503).json({ error: 'Authentication database is unavailable' });
  }
});

authRouter.post('/password-reset', async (req, res) => {
  try {
    await connectAuthDatabase();
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const user = email ? await findUserByEmail(email) : null;
    const response = { message: 'If an account exists for that email, a reset link has been created' };
    if (!user) return res.json(response);

    const token = randomBytes(32).toString('hex');
    const { error } = await getSupabaseClient().from('password_reset_tokens').insert({
      token_hash: resetTokenHash(token),
      user_id: user.id,
      expires_at: new Date(Date.now() + resetTokensLifetimeMs).toISOString(),
    });
    if (error) throw error;
    return res.json({ ...response, resetToken: process.env.NODE_ENV === 'production' ? undefined : token });
  } catch (error) {
    console.error('Password reset request error:', error);
    return res.status(503).json({ error: 'Authentication database is unavailable' });
  }
});

authRouter.post('/password-reset/confirm', async (req, res) => {
  try {
    await connectAuthDatabase();
    const { token, newPassword } = req.body as { token?: string; newPassword?: string };
    if (!token || !validatePassword(newPassword)) {
      return res.status(400).json({ error: 'A reset token and a password of 8 to 128 characters are required' });
    }
    const hashedToken = resetTokenHash(token);
    const { data: resetRecord, error: resetError } = await getSupabaseClient()
      .from('password_reset_tokens')
      .select('*')
      .eq('token_hash', hashedToken)
      .maybeSingle();
    if (resetError) throw resetError;
    if (!resetRecord || Date.parse(resetRecord.expires_at) < Date.now()) {
      if (resetRecord) {
        const { error } = await getSupabaseClient().from('password_reset_tokens').delete().eq('token_hash', hashedToken);
        if (error) throw error;
      }
      return res.status(400).json({ error: 'This reset link is invalid or has expired. Please request a new one.' });
    }

    const { data: user, error: updateError } = await getSupabaseClient().from('users')
      .update({ password_hash: await bcrypt.hash(newPassword, 12) })
      .eq('id', resetRecord.user_id)
      .select('*')
      .maybeSingle();
    if (updateError) throw updateError;
    if (!user) return res.status(404).json({ error: 'Account no longer exists' });

    const { error: deleteError } = await getSupabaseClient().from('password_reset_tokens').delete().eq('token_hash', hashedToken);
    if (deleteError) throw deleteError;
    return res.json({ message: 'Password updated. You can now sign in with your new password.' });
  } catch (error) {
    console.error('Password reset confirmation error:', error);
    return res.status(503).json({ error: 'Authentication database is unavailable' });
  }
});

authRouter.post('/logout', requireAuth, (_req, res) => res.json({ message: 'Logged out successfully' }));

export async function registerSalesAccount(req: Request, res: Response) {
  try {
    await connectAuthDatabase();
    const { name, password } = req.body as { name?: string; password?: string };
    if (!name?.trim() || !validatePassword(password)) {
      return res.status(400).json({ error: 'Name and a password of 8 to 128 characters are required' });
    }
    const normalizedEmail = salesEmailForName(name);
    if (await findUserByEmail(normalizedEmail)) return res.status(409).json({ error: 'An account with this email already exists' });
    const user = await createUser({
      name: name.trim(),
      email: normalizedEmail,
      password_hash: await bcrypt.hash(password, 12),
      role: 'pending',
      status: 'awaiting_approval',
    });
    return res.status(201).json({ message: 'Sales account request submitted for approval', email: normalizedEmail, user: publicUser(user) });
  } catch (error) {
    if (isUniqueViolation(error)) return res.status(409).json({ error: 'An account with this email already exists' });
    console.error('Sales account request error:', error);
    return res.status(503).json({ error: 'Authentication database is unavailable' });
  }
}

authRouter.post('/request-sales-account', registerSalesAccount);

export async function registerOwnerAccount(req: Request, res: Response) {
  try {
    await connectAuthDatabase();
    const { name, email, password, role = 'sales' } = req.body as { name?: string; email?: string; password?: string; role?: 'sales' | 'customer' };
    if (!name?.trim() || !email?.trim() || !validatePassword(password) || !['sales', 'customer'].includes(role)) {
      return res.status(400).json({ error: 'Name, email, password, and a sales or customer role are required' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (await findUserByEmail(normalizedEmail)) return res.status(409).json({ error: 'An account with this email already exists' });
    const user = await createUser({
      name: name.trim(),
      email: normalizedEmail,
      password_hash: await bcrypt.hash(password, 12),
      role,
    });
    const actor = (req as AuthenticatedRequest).user;
    if (actor) await recordPrivilegedActivity(actor, `created ${role} account ${normalizedEmail}`);
    return res.status(201).json({ message: 'Account created successfully by owner.', user: publicUser(user) });
  } catch (error) {
    if (isUniqueViolation(error)) return res.status(409).json({ error: 'An account with this email already exists' });
    console.error('Owner account creation error:', error);
    return res.status(503).json({ error: 'Authentication database is unavailable' });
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
    const { name, email, password } = req.body as { name?: string; email?: string; password?: string };
    if (!name?.trim() || !email?.trim() || !validatePassword(password)) {
      return res.status(400).json({ error: 'Name, email, and a password of 8 to 128 characters are required' });
    }
    const { data: existingOwner, error: ownerError } = await getSupabaseClient()
      .from('users').select('id').eq('role', 'owner').maybeSingle();
    if (ownerError) throw ownerError;
    if (existingOwner) return res.status(409).json({ error: 'An owner account already exists. Please sign in.' });

    const normalizedEmail = email.trim().toLowerCase();
    if (await findUserByEmail(normalizedEmail)) return res.status(409).json({ error: 'An account with this email already exists' });
    const user = await createUser({
      name: name.trim(),
      email: normalizedEmail,
      password_hash: await bcrypt.hash(password, 12),
      role: 'owner',
    });
    return res.status(201).json({ message: 'Owner account created successfully. You can now sign in.', user: publicUser(user), token: issueAccessToken(user) });
  } catch (error) {
    if (isUniqueViolation(error)) {
      const message = typeof error === 'object' && error !== null && 'message' in error && String(error.message).includes('users_one_owner_idx')
        ? 'An owner account already exists. Please sign in.'
        : 'An account with this email already exists';
      return res.status(409).json({ error: message });
    }
    console.error('Owner bootstrap error:', error);
    return res.status(503).json({ error: 'Authentication database is unavailable' });
  }
}

authRouter.post('/owner/register', registerOwnerBootstrap);
authRouter.post('/admin/create-account', requireAuth, requireSystemAdmin, registerOwnerAccount);

async function listPendingUsers() {
  const { data, error } = await getSupabaseClient().from('users')
    .select('*')
    .eq('role', 'pending')
    .eq('status', 'awaiting_approval')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

async function approvePendingUser(id: string, role: 'admin' | 'sales') {
  const { data, error } = await getSupabaseClient().from('users')
    .update({ role, status: 'active' })
    .eq('id', id)
    .eq('role', 'pending')
    .select('*')
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function deletePendingUser(id: string) {
  const { data, error } = await getSupabaseClient().from('users')
    .delete()
    .eq('id', id)
    .eq('role', 'pending')
    .select('id')
    .maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

authRouter.get('/pending-accounts', requireAuth, requireAnyRole('admin', 'owner'), async (_req, res) => {
  try {
    await connectAuthDatabase();
    return res.json({ accounts: (await listPendingUsers()).map(publicUser) });
  } catch (error) {
    console.error('Pending account query error:', error);
    return res.status(503).json({ error: 'Authentication database is unavailable' });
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
    return res.status(503).json({ error: 'Authentication database is unavailable' });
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
    return res.status(503).json({ error: 'Authentication database is unavailable' });
  }
});

authRouter.get('/users', requireAuth, requireAdminAccess, async (_req, res) => {
  try {
    await connectAuthDatabase();
    const { data, error } = await getSupabaseClient().from('users')
      .select('*')
      .not('role', 'in', '("owner","pending")')
      .eq('status', 'active')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return res.json(data.map(publicUser));
  } catch (error) {
    console.error('User account query error:', error);
    return res.status(503).json({ error: 'Authentication database is unavailable' });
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
    const { error } = await getSupabaseClient().from('users').delete().eq('id', userId);
    if (error) throw error;
    const actor = (req as AuthenticatedRequest).user;
    if (actor) await recordPrivilegedActivity(actor, `deleted account ${target.email} (role: ${target.role})`);
    return res.json({ message: `Account ${target.email} deleted` });
  } catch (error) {
    console.error('Account deletion error:', error);
    return res.status(503).json({ error: 'Authentication database is unavailable' });
  }
});

pendingAccountsRouter.get('/pending', requireAuth, requireAnyRole('admin', 'owner'), async (_req, res) => {
  try {
    await connectAuthDatabase();
    return res.json((await listPendingUsers()).map(publicUser));
  } catch (error) {
    console.error('Pending account query error:', error);
    return res.status(503).json({ error: 'Authentication database is unavailable' });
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
      return res.status(403).json({ error: 'Owner accounts may only approve sales-person accounts' });
    }
    const user = await approvePendingUser(userId, role);
    if (!user) return res.status(404).json({ error: 'Pending account not found' });
    return res.json({ message: 'Account approved', user: publicUser(user) });
  } catch (error) {
    console.error('Pending account approval error:', error);
    return res.status(503).json({ error: 'Authentication database is unavailable' });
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
    return res.status(503).json({ error: 'Authentication database is unavailable' });
  }
});

export function generateTwoFactorSecret() {
  return authenticator.generateSecret();
}

export function createResetId() {
  return randomUUID();
}

export const authorizeRole = requireRole;
export const authorizeAnyRole = requireAnyRole;
