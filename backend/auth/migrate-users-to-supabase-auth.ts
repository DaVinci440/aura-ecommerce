import dotenv from 'dotenv';
import { getSupabaseClient } from '../supabase';

dotenv.config();

interface LegacyUser {
  id: string;
  name: string;
  email: string;
  role: 'owner' | 'admin' | 'sales' | 'customer' | 'pending';
  status: 'active' | 'awaiting_approval' | 'rejected';
  created_at: string;
}

interface AuthUserInfo {
  id: string;
  invited: boolean;
}

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function listAuthUsers() {
  const users = new Map<string, AuthUserInfo>();
  const supabase = getSupabaseClient();
  for (let page = 1; ; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 100 });
    if (error) throw error;
    for (const user of data.users) {
      if (user.email) users.set(user.email.toLowerCase(), {
        id: user.id,
        invited: Boolean(user.invited_at),
      });
    }
    if (data.users.length < 100) return users;
  }
}

async function migrateLegacyUsers() {
  const supabase = getSupabaseClient();
  const { data: legacyUsers, error } = await supabase.from('users')
    .select('id,name,email,role,status,created_at')
    .order('created_at', { ascending: true });
  if (error) throw error;

  const typedUsers = legacyUsers as LegacyUser[];
  const invalidEmailCount = typedUsers.filter(user => !isValidEmail(user.email.trim())).length;
  if (invalidEmailCount) {
    throw new Error(`${invalidEmailCount} legacy account(s) have invalid email addresses. Correct them in public.users before migrating; no invitations were sent.`);
  }
  const emails = typedUsers.map(user => user.email.trim().toLowerCase());
  if (new Set(emails).size !== emails.length) {
    throw new Error('Legacy accounts contain duplicate email addresses. Resolve duplicates before migrating; no invitations were sent.');
  }

  const authUsers = await listAuthUsers();
  let invited = 0;
  let alreadyMigrated = 0;
  let rejected = 0;

  for (const legacyUser of typedUsers) {
    const email = legacyUser.email.trim().toLowerCase();
    if (legacyUser.status === 'rejected') {
      rejected += 1;
      continue;
    }

    let authUser = authUsers.get(email);
    if (authUser) {
      const { data: existingProfile, error: profileLookupError } = await supabase.from('profiles')
        .select('legacy_user_id')
        .eq('id', authUser.id)
        .maybeSingle();
      if (profileLookupError) throw profileLookupError;
      if (existingProfile?.legacy_user_id === legacyUser.id) {
        alreadyMigrated += 1;
        continue;
      }
      if (existingProfile && !authUser.invited) {
        throw new Error('A non-migration Auth account already uses a legacy email. Resolve it before continuing.');
      }
      if (!existingProfile && !authUser.invited) {
        throw new Error('An Auth account already exists without a profile; resolve it before continuing.');
      }
    }

    let createdByThisRun = false;
    if (!authUser) {
      const redirectTo = process.env.APP_URL && !process.env.APP_URL.startsWith('MY_')
        ? process.env.APP_URL
        : undefined;
      const { data: inviteData, error: inviteError } = await supabase.auth.admin.inviteUserByEmail(email, {
        data: { name: legacyUser.name },
        ...(redirectTo ? { redirectTo } : {}),
      });
      if (inviteError) throw inviteError;
      if (!inviteData.user) throw new Error('Supabase Auth did not return the invited user');
      authUser = { id: inviteData.user.id, invited: true };
      authUsers.set(email, authUser);
      createdByThisRun = true;
    }

    const { error: profileError } = await supabase.from('profiles').upsert({
      id: authUser.id,
      email,
      name: legacyUser.name,
      role: legacyUser.role,
      status: legacyUser.status,
      mfa_enabled: false,
      legacy_user_id: legacyUser.id,
      created_at: legacyUser.created_at,
    });
    if (profileError) {
      if (createdByThisRun) {
        const { error: cleanupError } = await supabase.auth.admin.deleteUser(authUser.id);
        if (cleanupError) console.error('Could not remove an invited Auth user after profile migration failed:', cleanupError);
      }
      throw profileError;
    }

    invited += 1;
  }

  console.log(`Legacy accounts processed. Invitations sent: ${invited}; already migrated: ${alreadyMigrated}; rejected accounts skipped: ${rejected}.`);
  console.log('Invited users must accept the email invitation and set a new password. TOTP factors must be enrolled again in Supabase Auth.');
}

try {
  await migrateLegacyUsers();
} catch (error) {
  console.error('Account migration failed:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
