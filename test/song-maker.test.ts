import { createServer } from 'node:http';
import { mkdtempSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, test } from 'vitest';
// @ts-expect-error plain script
import { local, make, request } from '../tools/song-maker.mjs';

const songs = JSON.parse(readFileSync(new URL('../tools/songs.json', import.meta.url), 'utf8'));
const asked: any[] = []; let polls = 0; let broken = false;
const server = createServer((q, s) => {
  let body = ''; q.on('data', (d) => (body += d)); q.on('end', () => {
    const say = (data: unknown) => { s.setHeader('content-type', 'application/json'); s.end(JSON.stringify({ data, code: 200, error: null })); };
    if (q.url === '/health') return say({ status: 'ok' });
    if (q.url === '/release_task') { asked.push(JSON.parse(body)); return say({ task_id: `t${asked.length}`, status: 'queued' }); }
    if (q.url === '/query_result') { const id = JSON.parse(body).task_id_list[0]; return say([{ task_id: id, status: polls++ % 2, result: JSON.stringify([{ file: '/v1/audio?path=x.mp3' }]) }]); }
    s.end(broken ? 'no' : Buffer.concat([Buffer.from('ID3'), Buffer.alloc(30_000)]));
  });
});
const base = await new Promise<string>((r) => server.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${(server.address() as any).port}`)));
afterAll(() => { server.close(); });

test('the song maker only talks to this computer', () => {
  expect(local('http://127.0.0.1:8001')).toBe('http://127.0.0.1:8001');
  for (const bad of ['http://localhost:8001', 'https://127.0.0.1:1', 'http://example.com', 'http://127.0.0.1:1/x', 'http://a:b@127.0.0.1:1']) expect(() => local(bad)).toThrow();
});
test('it makes each song once, with the words, key and speed asked for', async () => {
  const out = mkdtempSync(join(tmpdir(), 'songs-')), go = () => make({ endpoint: base, songs, out, takes: 1, every: 1, log: () => {} });
  await go(); expect(asked.length).toBe(songs.length);
  expect(asked[0]).toMatchObject({ bpm: 122, key_scale: 'E major', lyrics: songs[0].lyrics, use_random_seed: false, seed: 4100 });
  expect(existsSync(join(out, 'station-dance-1.mp3'))).toBe(true);
  await go(); expect(asked.length).toBe(songs.length);
});
test('a broken file is not kept', async () => {
  broken = true; const out = mkdtempSync(join(tmpdir(), 'songs-'));
  await expect(make({ endpoint: base, songs, out, takes: 1, every: 1, log: () => {} })).rejects.toThrow('broken');
  expect(existsSync(join(out, 'station-dance-1.mp3'))).toBe(false);
  expect(() => request({ ...songs[0], id: '../x' }, 0)).toThrow();
});
