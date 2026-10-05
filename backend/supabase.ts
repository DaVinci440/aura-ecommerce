import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type UserRole = 'owner' | 'admin' | 'sales' | 'customer' | 'pending';
export type UserStatus = 'active' | 'awaiting_approval' | 'rejected';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  two_factor_enabled: boolean;
  two_factor_secret: string | null;
  status: UserStatus;
  created_at: string;
}

export interface ProfileRecord {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  mfa_enabled: boolean;
  legacy_user_id: string | null;
  created_at: string;
}

interface ActivityRecord {
  id: string;
  user: string;
  role: UserRole;
  action: string;
  timestamp: string;
}

interface SpecRecord {
  id: string;
  title: string;
  url: string;
  description: string | null;
  kind: 'specification' | 'wireframe' | 'documentation';
  created_at: string;
  updated_at: string;
  created_by: string;
}

interface PasswordResetRecord {
  token_hash: string;
  user_id: string;
  expires_at: string;
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRecord;
        Insert: Omit<ProfileRecord, 'created_at' | 'mfa_enabled' | 'legacy_user_id'> & {
          created_at?: string;
          mfa_enabled?: boolean;
          legacy_user_id?: string | null;
        };
        Update: Partial<Omit<ProfileRecord, 'id' | 'created_at'>>;
        Relationships: [];
      };
      users: {
        Row: UserRecord;
        Insert: Omit<UserRecord, 'id' | 'created_at'> & { id?: string; created_at?: string };
        Update: Partial<Omit<UserRecord, 'id'>>;
        Relationships: [];
      };
      activities: {
        Row: ActivityRecord;
        Insert: Omit<ActivityRecord, 'id' | 'timestamp'> & { id?: string; timestamp?: string };
        Update: Partial<Omit<ActivityRecord, 'id'>>;
        Relationships: [];
      };
      specs: {
        Row: SpecRecord;
        Insert: Omit<SpecRecord, 'id' | 'created_at' | 'updated_at'> & { id?: string; created_at?: string; updated_at?: string };
        Update: Partial<Omit<SpecRecord, 'id'>>;
        Relationships: [];
      };
      password_reset_tokens: {
        Row: PasswordResetRecord;
        Insert: PasswordResetRecord;
        Update: Partial<PasswordResetRecord>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

let client: SupabaseClient<any> | undefined;

export function getSupabaseClient(): SupabaseClient<any> {
  if (client) return client;

  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured');
  }

  client = createClient<Database>(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return client;
}

export async function connectAuthDatabase(): Promise<void> {
  getSupabaseClient();
}
