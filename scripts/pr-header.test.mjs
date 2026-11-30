import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { squashHeaderOf } from './pr-header.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = resolve(ROOT, 'scripts/pr-header.mjs');
const LIMIT = 72;

const runHeader = ({ args }) =>
  execFileSync('node', [SCRIPT, ...args], { encoding: 'utf8' }).trimEnd();

describe('squashHeaderOf', () => {
  it('is the title followed by the pull request number in parentheses', () => {
    assert.equal(
      squashHeaderOf({ title: 'ci(repo): lint the squash header', number: 2540 }),
      'ci(repo): lint the squash header (#2540)',
    );
  });

  it('stays within the commit header limit for a 62 character title and a 4 digit number', () => {
    const title = `fix(desktop): ${'a'.repeat(48)}`;
    assert.equal(title.length, 62);
    assert.ok(squashHeaderOf({ title, number: 9999 }).length <= LIMIT);
  });
});

describe('pr-header script', () => {
  it('prints the linted header for a title and a number', () => {
    assert.equal(
      runHeader({ args: ['fix(core): keep the pick', '77'] }),
      'fix(core): keep the pick (#77)',
    );
  });

  it('keeps shell characters in the title as they are', () => {
    assert.equal(
      runHeader({ args: ['fix(core): $HOME `id` "q"', '5'] }),
      'fix(core): $HOME `id` "q" (#5)',
    );
  });

  it('fails without a number', () => {
    const result = spawnSync('node', [SCRIPT, 'fix(core): x', ''], { encoding: 'utf8' });
    assert.equal(result.status, 1);
  });
});

describe('ci pull request title step', () => {
  const workflow = readFileSync(resolve(ROOT, '.github/workflows/ci.yml'), 'utf8');
  const block = workflow.slice(workflow.indexOf('      - name: pull request title'));
  const step = block.slice(0, block.indexOf('\n\n'));

  it('lints the header the script builds from the title and the number', () => {
    assert.match(step, /PR_NUMBER: \$\{\{ github\.event\.pull_request\.number \}\}/);
    assert.match(
      step,
      /node scripts\/pr-header\.mjs "\$PR_TITLE" "\$PR_NUMBER" \| pnpm exec commitlint/,
    );
  });
});
