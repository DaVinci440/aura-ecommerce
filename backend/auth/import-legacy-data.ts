import { readFile } from 'node:fs/promises';
import dotenv from 'dotenv';
import { getSupabaseClient, UserRole, UserStatus } from '../supabase';

dotenv.config();

type JsonObject = Record<string, unknown>;

const validRoles: UserRole[] = ['owner', 'admin', 'sales', 'customer', 'pending'];
const validActivityRoles = ['owner', 'admin', 'sales', 'customer'] as const;
const validStatuses: UserStatus[] = ['active', 'awaiting_approval', 'rejected'];
const validSpecKinds = ['specification', 'wireframe', 'documentation'] as const;

function objectValue(value: unknown, field: string): JsonObject {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`Invalid export record: ${field} must be an object`);
  }
  return value as JsonObject;
}

function requiredString(record: JsonObject, field: string) {
  const value = record[field];
  if (typeof value !== 'string' || !value.trim()) throw new Error(`Invalid export record: ${field} is required`);
  return value.trim();
}

function mongoId(record: JsonObject) {
  const id = record._id ?? record.id;
  if (typeof id === 'string' && id.trim()) return id.trim();
  if (id && typeof id === 'object' && '$oid' in id && typeof id.$oid === 'string') return id.$oid;
  throw new Error('Invalid export record: _id must be a string or an Extended JSON ObjectId');
}

function isoDate(value: unknown, field: string) {
  let dateValue = value;
  if (dateValue && typeof dateValue === 'object' && '$date' in dateValue) {
    dateValue = dateValue.$date;
    if (dateValue && typeof dateValue === 'object' && '$numberLong' in dateValue) {
      dateValue = Number(dateValue.$numberLong);
    }
  }
  if (typeof dateValue !== 'string' && typeof dateValue !== 'number') {
    throw new Error(`Invalid export record: ${field} must be a valid date`);
  }
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) throw new Error(`Invalid export record: ${field} must be a valid date`);
  return date.toISOString();
}

async function readExport(path: string) {
  const content = await readFile(path, 'utf8');
  const parsed: unknown = JSON.parse(content);
  if (!Array.isArray(parsed)) throw new Error(`Export file must contain a JSON array: ${path}`);
  return parsed;
}

async function importUsers(path: string) {
  const records = await readExport(path);
  const rows = records.map(value => {
    const record = objectValue(value, 'user');
    const role = requiredString(record, 'role');
    const status = typeof record.status === 'string' ? record.status : 'active';
    if (!validRoles.includes(role as UserRole)) throw new Error(`Invalid user role in export: ${role}`);
    if (!validStatuses.includes(status as UserStatus)) throw new Error(`Invalid user status in export: ${status}`);
    const email = requiredString(record, 'email').toLowerCase();
    const passwordHash = typeof record.passwordHash === 'string' && record.passwordHash.trim()
      ? record.passwordHash.trim()
      : requiredString(record, 'password_hash');

    return {
      id: mongoId(record),
      name: requiredString(record, 'name'),
      email,
      password_hash: passwordHash,
      role: role as UserRole,
      two_factor_enabled: record.twoFactorEnabled === true || record.two_factor_enabled === true,
      two_factor_secret: typeof record.twoFactorSecret === 'string'
        ? record.twoFactorSecret
        : typeof record.two_factor_secret === 'string' ? record.two_factor_secret : null,
      status: status as UserStatus,
      created_at: isoDate(record.createdAt ?? record.created_at, 'createdAt'),
    };
  });

  for (let start = 0; start < rows.length; start += 250) {
    const { error } = await getSupabaseClient().from('users').upsert(rows.slice(start, start + 250), { onConflict: 'id' });
    if (error) throw error;
  }
  return rows.length;
}

async function importActivities(path: string) {
  const records = await readExport(path);
  const rows = records.map(value => {
    const record = objectValue(value, 'activity');
    const role = requiredString(record, 'role');
    if (!validActivityRoles.some(validRole => validRole === role)) {
      throw new Error(`Invalid activity role in export: ${role}`);
    }
    const action = requiredString(record, 'action');
    if (action.length > 500) throw new Error('Activity action exceeds the 500 character database limit');
    return {
      id: mongoId(record),
      user: requiredString(record, 'user'),
      role: role as typeof validActivityRoles[number],
      action,
      timestamp: isoDate(record.timestamp, 'timestamp'),
    };
  });

  for (let start = 0; start < rows.length; start += 250) {
    const { error } = await getSupabaseClient().from('activities').upsert(rows.slice(start, start + 250), { onConflict: 'id' });
    if (error) throw error;
  }
  return rows.length;
}

async function importSpecs(path: string) {
  const records = await readExport(path);
  const rows = records.map(value => {
    const record = objectValue(value, 'specification');
    const kind = requiredString(record, 'kind');
    if (!validSpecKinds.some(validKind => validKind === kind)) {
      throw new Error(`Invalid specification kind in export: ${kind}`);
    }
    const description = record.description;
    if (description !== undefined && description !== null && typeof description !== 'string') {
      throw new Error('Invalid export record: description must be a string');
    }
    const createdBy = typeof record.createdBy === 'string' && record.createdBy.trim()
      ? record.createdBy.trim()
      : requiredString(record, 'created_by');
    return {
      id: mongoId(record),
      title: requiredString(record, 'title'),
      url: requiredString(record, 'url'),
      description: typeof description === 'string' ? description : null,
      kind: kind as typeof validSpecKinds[number],
      created_at: isoDate(record.createdAt ?? record.created_at, 'createdAt'),
      updated_at: isoDate(record.updatedAt ?? record.updated_at, 'updatedAt'),
      created_by: createdBy,
    };
  });

  for (let start = 0; start < rows.length; start += 250) {
    const { error } = await getSupabaseClient().from('specs').upsert(rows.slice(start, start + 250), { onConflict: 'id' });
    if (error) throw error;
  }
  return rows.length;
}

async function main() {
  const usersPath = process.env.LEGACY_USERS_JSON;
  const activitiesPath = process.env.LEGACY_ACTIVITY_JSON;
  const specsPath = process.env.LEGACY_SPECS_JSON;
  if (!usersPath || !activitiesPath || !specsPath) {
    throw new Error('Set LEGACY_USERS_JSON, LEGACY_ACTIVITY_JSON, and LEGACY_SPECS_JSON to JSON-array export file paths');
  }

  const importedUsers = await importUsers(usersPath);
  const importedActivities = await importActivities(activitiesPath);
  const importedSpecs = await importSpecs(specsPath);
  console.log(`Imported ${importedUsers} users, ${importedActivities} activity records, and ${importedSpecs} specifications into Supabase.`);
}

main().catch(error => {
  console.error('Legacy data import failed:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
