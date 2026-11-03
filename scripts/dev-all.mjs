import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const tasks = ['dev:api', 'dev:storefront', 'dev:pos'];
const npmCli = process.env.npm_execpath;
const command = npmCli ? process.execPath : process.platform === 'win32' ? 'npm.cmd' : 'npm';
const children = [];
let stopping = false;

function stopAll(signal = 'SIGTERM') {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode !== null || child.signalCode !== null) continue;
    child.kill(process.platform === 'win32' ? undefined : signal);
  }
}

process.on('SIGINT', () => stopAll('SIGINT'));
process.on('SIGTERM', () => stopAll('SIGTERM'));

for (const task of tasks) {
  const args = npmCli ? [npmCli, 'run', task] : ['run', task];
  const child = spawn(command, args, {
    cwd: root,
    env: process.env,
    stdio: 'inherit',
    shell: !npmCli && process.platform === 'win32',
  });
  children.push(child);
  child.on('error', error => {
    console.error(`Could not start ${task}:`, error.message);
    stopAll();
    process.exitCode = 1;
  });
  child.on('exit', (code, signal) => {
    if (stopping) return;
    if (code !== 0) {
      console.error(`${task} exited ${signal ? `after ${signal}` : `with code ${code}`}. Stopping the other apps.`);
      process.exitCode = code ?? 1;
    }
    stopAll();
  });
}
