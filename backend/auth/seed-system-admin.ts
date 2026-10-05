import dotenv from 'dotenv';
import { seedSystemAdmin } from './auth';

dotenv.config();

const email = process.env.SYSTEM_ADMIN_EMAIL;
const password = process.env.SYSTEM_ADMIN_PASSWORD;
if (!email || !password) throw new Error('SYSTEM_ADMIN_EMAIL and SYSTEM_ADMIN_PASSWORD must be provided through the environment');

(async () => {
  try {
    await seedSystemAdmin(email, password);
    process.exitCode = 0;
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
})();
