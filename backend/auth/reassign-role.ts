import dotenv from 'dotenv';
import { reassignRole } from './auth';

dotenv.config();

const email = process.env.REASSIGN_EMAIL || '';
const role = process.env.REASSIGN_ROLE;

if (role !== 'owner' && role !== 'admin' && role !== 'sales' && role !== 'customer') {
  throw new Error('REASSIGN_ROLE must be owner, admin, sales, or customer');
}

try {
  const user = await reassignRole(email, role);
  console.log(`Updated ${user.email} to role: ${user.role}`);
  process.exitCode = 0;
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
