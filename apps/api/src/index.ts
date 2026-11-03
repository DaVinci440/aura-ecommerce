// Transitional launcher: keep the proven API running while routes are moved
// into apps/api in small, reviewable steps.
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../../../', import.meta.url)));
await import('../../../server.ts');
