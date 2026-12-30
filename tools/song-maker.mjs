#!/usr/bin/env node
// Makes the songs in songs.json with a song model that already runs on this computer, and saves them in a folder to listen to.
// It works like the "Local AI" worker of FreeAppStore: it talks to 127.0.0.1 only, installs nothing, opens nothing,
// makes one song at a time, and carries on where it stopped. Nothing reaches the game until a person has listened.
//
//   node tools/song-maker.mjs [--endpoint http://127.0.0.1:8001] [--songs tools/songs.json] [--out made-songs] [--takes 2] [--only id]
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** The address of the model: this computer, plain, with no path. Anything else is refused. */
export function local(address) {
  const u = new URL(address);
  if (u.protocol !== 'http:' || u.hostname !== '127.0.0.1' || u.pathname !== '/' || u.search || u.username || u.password)
    throw new Error('The model must run on this computer: http://127.0.0.1:<port>');
  return u.origin;
}

/** One song as the model wants it. The seed is fixed, so the same request gives the same song again. */
export function request(song, take) {
  for (const k of ['id', 'style', 'lyrics', 'bpm', 'key', 'seconds', 'seed']) if (song[k] === undefined) throw new Error(`Song ${song.id ?? '?'} has no ${k}`);
  if (!/^[a-z0-9-]{1,40}$/.test(song.id)) throw new Error(`Bad song id: ${song.id}`);
  return {
    task_type: 'text2music', prompt: song.style, lyrics: song.lyrics, vocal_language: song.language ?? 'en',
    bpm: song.bpm, key_scale: song.key, time_signature: '4', audio_duration: song.seconds,
    use_random_seed: false, seed: song.seed + take, batch_size: 1, audio_format: 'mp3',
    // Keep the words, the key and the speed that were asked for
    thinking: true, use_cot_caption: false, use_cot_language: false,
  };
}

async function call(base, path, body) {
  const r = await fetch(base + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), redirect: 'error' } : { redirect: 'error' });
  if (r.status === 429) return null;
  if (!r.ok) throw new Error(`The model answered ${r.status} to ${path}`);
  const j = await r.json();
  if (j.error) throw new Error(`The model says: ${j.error}`);
  return j.data;
}

export async function make({ endpoint, songs, out, takes = 2, only, every = 3000, longest = 40 * 60_000, log = console.log }) {
  const base = local(endpoint);
  await call(base, '/health').catch(() => { throw new Error(`No song model answers at ${base}. Start it first.`); });
  await mkdir(out, { recursive: true });
  const listFile = join(out, 'made.json');
  const made = existsSync(listFile) ? JSON.parse(await readFile(listFile, 'utf8')) : {};
  for (const song of songs) {
    if (only && song.id !== only) continue;
    for (let take = 0; take < takes; take++) {
      const name = `${song.id}-${take + 1}.mp3`, asked = request(song, take), same = JSON.stringify(asked);
      if (made[name]?.asked === same && existsSync(join(out, name))) { log(`${name}: already made`); continue; }
      const start = Date.now();
      let task;
      while (!(task = await call(base, '/release_task', asked))) await wait(every);
      let done;
      for (;;) {
        const [t] = (await call(base, '/query_result', { task_id_list: [task.task_id] })) ?? [];
        if (t?.status === 2) throw new Error(`${name}: the model could not make it`);
        if (t?.status === 1) { done = JSON.parse(t.result)[0]; break; }
        if (Date.now() - start > longest) throw new Error(`${name}: took too long`);
        await wait(every);
      }
      if (!done?.file?.startsWith('/v1/audio?')) throw new Error(`${name}: the model gave no sound file`);
      const r = await fetch(base + done.file, { redirect: 'error' });
      const bytes = new Uint8Array(await r.arrayBuffer());
      const mp3 = (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) || String.fromCharCode(...bytes.subarray(0, 3)) === 'ID3';
      if (!r.ok || !mp3 || bytes.length < 20_000) throw new Error(`${name}: the sound file is broken`);
      await writeFile(join(out, name + '.part'), bytes);
      await rename(join(out, name + '.part'), join(out, name));
      made[name] = { asked: same, seconds: Math.round((Date.now() - start) / 1000), model: done.dit_model ?? '', heard: false };
      await writeFile(listFile, JSON.stringify(made, null, 1));
      log(`${name}: made in ${made[name].seconds} s`);
    }
  }
  return made;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
  const songs = JSON.parse(await readFile(arg('songs', join(HERE, 'songs.json')), 'utf8'));
  make({ endpoint: arg('endpoint', 'http://127.0.0.1:8001'), songs, out: arg('out', 'made-songs'), takes: Number(arg('takes', 2)), only: arg('only') })
    .then(() => console.log('Done. Listen to each song before it goes into the game.'))
    .catch((e) => { console.error(e.message); process.exit(1); });
}
