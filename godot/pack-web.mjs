// Run after exporting the Web preset to keep the optional runtime under 10 MB.
import { readFile, writeFile, unlink } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

const directory = new URL('../public/floor3d/', import.meta.url);
const raw = new URL('floor.wasm', directory);
const packed = new URL('floor-engine.bin', directory);
await writeFile(packed, gzipSync(await readFile(raw), { level: 9 }));
await unlink(raw);
