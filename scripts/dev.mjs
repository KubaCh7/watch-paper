// Dev runner: Vite dev server for the renderer, esbuild for main/preload, then Electron.
import { createServer } from 'vite';
import { spawn } from 'node:child_process';
import { execSync } from 'node:child_process';
import electronPath from 'electron';

execSync('node scripts/build-electron.mjs', { stdio: 'inherit' });
const server = await createServer({ configFile: 'vite.config.mts' });
await server.listen();
const url = `http://localhost:${server.config.server.port}`;
const child = spawn(electronPath, ['.'], { stdio: 'inherit', env: { ...process.env, VITE_DEV_SERVER_URL: url } });
child.on('close', async (code) => { await server.close(); process.exit(code ?? 0); });
