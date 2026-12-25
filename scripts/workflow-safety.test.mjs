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

describe('checkout', () => {
  it('leaves no token on disk, except for the tap that is pushed', () => {
    const kept = sources.flatMap(({ path, text }) =>
      text
        .split(/^ {6}- /m)
        .filter((step) => step.includes('uses: actions/checkout@'))
        .filter((step) => !/^ {10}persist-credentials: false$/m.test(step))
        .map((step) => `${path}: ${step.match(/^name: (.+)$/m)?.[1]}`),
    );
    assert.deepEqual(kept, ['.github/workflows/homebrew.yml: checkout tap']);
  });
});

describe('the Vercel token', () => {
  const { text } = sources.find(({ path }) => path.endsWith('vercel.yml'));
  const [head, ...steps] = text.split(/^ {6}- /m);

  it('is given to steps that talk to Vercel, never to the job or the build', () => {
    assert.doesNotMatch(head, /VERCEL_TOKEN/);
    const holders = steps
      .filter((step) => /^ +VERCEL_TOKEN: /m.test(step))
      .map((step) => step.match(/^name: (.+)$/m)?.[1]);
    assert.deepEqual(holders, ['last production deploy', 'pull settings', 'deploy']);
  });

  it('is never next to a script of the repository', () => {
    const mixed = steps.filter(
      (step) => /^ +VERCEL_TOKEN: /m.test(step) && step.includes('matrix.decision'),
    );
    assert.deepEqual(mixed, []);
  });
});
