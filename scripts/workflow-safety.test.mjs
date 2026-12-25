import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PINNED = /^[\w.-]+\/[\w./-]+@[0-9a-f]{40} # \S+$/;

const yamlFilesIn = ({ folder }) =>
  readdirSync(join(root, folder), { recursive: true })
    .map((name) => join(folder, String(name)))
    .filter((path) => path.endsWith('.yml'));

const sources = [
  ...yamlFilesIn({ folder: '.github/workflows' }),
  ...yamlFilesIn({ folder: '.github/actions' }),
].map((path) => ({ path, text: readFileSync(join(root, path), 'utf8') }));

describe('workflow actions', () => {
  it('pins every outside action to a full commit with its version', () => {
    const loose = sources.flatMap(({ path, text }) =>
      [...text.matchAll(/^\s*(?:- )?uses: (.+)$/gm)]
        .map(([, target]) => target.trim())
        .filter((target) => !target.startsWith('./') && !PINNED.test(target))
        .map((target) => `${path}: ${target}`),
    );
    assert.deepEqual(loose, []);
  });
});
