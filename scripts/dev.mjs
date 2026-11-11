import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const api = spawn(process.execPath, ['api/server.mjs'], {
  cwd: root,
  stdio: 'inherit',
});
const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', ...process.argv.slice(2)], {
  cwd: root,
  stdio: 'inherit',
});

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of [api, vite]) {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
  }
  process.exitCode = code;
}

api.on('error', (error) => {
  process.stderr.write(`No se pudo iniciar el backend: ${error.message}\n`);
  stop(1);
});
vite.on('error', (error) => {
  process.stderr.write(`No se pudo iniciar Vite: ${error.message}\n`);
  stop(1);
});
api.on('exit', (code) => {
  if (!stopping && code !== 0) stop(code ?? 1);
});
vite.on('exit', (code) => {
  if (!stopping) stop(code ?? 0);
});
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
