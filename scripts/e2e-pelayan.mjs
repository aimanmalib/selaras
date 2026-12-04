// Starts the built app for Playwright with a throwaway state folder and a test-only account (not a real credential).
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { binaApp, binaKonteks } from '../dist/web/pelayan.js';

const folder = mkdtempSync(path.join(tmpdir(), 'selaras-e2e-'));
const k = binaKonteks({ folderContoh: folder });
await k.stor.tetapkanAkaun(process.env.E2E_EMAIL ?? 'owner@example.test', process.env.E2E_PASSWORD ?? 'e2e-only-password');
const app = binaApp(k);
const port = Number(process.env.PORT ?? 3417);
await app.listen({ port, host: '127.0.0.1' });
const tutup = async () => {
  await app.close();
  rmSync(folder, { recursive: true, force: true });
  process.exit(0);
};
process.on('SIGTERM', tutup);
process.on('SIGINT', tutup);
