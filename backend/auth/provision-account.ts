import dotenv from 'dotenv';
import { provisionAccount } from './auth';

dotenv.config();

const name = process.env.PROVISION_NAME || '';
const email = process.env.PROVISION_EMAIL || '';
const password = process.env.PROVISION_PASSWORD || '';
const role = process.env.PROVISION_ROLE;

if (role !== 'owner' && role !== 'admin' && role !== 'sales') {
  throw new Error('PROVISION_ROLE must be owner, admin, or sales');
}

try {
  const user = await provisionAccount(name, email, password, role);
  console.log(`Provisioned ${user.role} account: ${user.email}`);
  process.exitCode = 0;
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}