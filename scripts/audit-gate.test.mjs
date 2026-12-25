import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { execFileSync } from 'node:child_process';
import {
  classifyAudit,
  cratesAuditOf,
  NIGHTLY_TARGETS,
  nightlyVerdictOf,
  verdictOf,
} from './audit-gate.mjs';

describe('NIGHTLY_TARGETS', () => {
  it('reads every Rust lock file of the repository', () => {
    const tracked = execFileSync('git', ['ls-files', '*Cargo.lock'], { encoding: 'utf8' })
      .trim()
      .split('\n');
    const audited = NIGHTLY_TARGETS.filter(({ command }) => command === 'cargo').map(({ args }) =>
      args.at(-1),
    );
    assert.deepEqual(audited.toSorted(), tracked.toSorted());
  });
});

describe('cratesAuditOf', () => {
  it('lists the crates with an advisory', () => {
    const stdout = JSON.stringify({
      vulnerabilities: {
        found: true,
        count: 1,
        list: [
          {
            advisory: { id: 'RUSTSEC-2026-0001', title: 'a crash on bad input' },
            package: { name: 'ledger-core', version: '1.2.3' },
          },
        ],
      },
    });
    assert.deepEqual(cratesAuditOf({ stdout }), {
      result: 'advisory',
      lines: ['ledger-core 1.2.3: RUSTSEC-2026-0001 a crash on bad input'],
    });
  });

  it('reads an empty list as clean', () => {
    const stdout = JSON.stringify({ vulnerabilities: { found: false, count: 0, list: [] } });
    assert.equal(cratesAuditOf({ stdout }).result, 'clean');
  });

  it('never reads a missing tool or a failed download as clean', () => {
    assert.equal(cratesAuditOf({ stdout: '' }).result, 'unavailable');
    assert.equal(cratesAuditOf({ stdout: '{}' }).result, 'unavailable');
  });
});

describe('nightlyVerdictOf', () => {
  it('is green only when every list was read and is clean', () => {
    const results = [{ name: 'app packages', result: 'clean' }];
    assert.deepEqual(nightlyVerdictOf({ results }), { exitCode: 0, message: '' });
  });

  it('fails and names what has an advisory and what was not checked', () => {
    const results = [
      { name: 'app packages', result: 'unavailable' },
      { name: 'app crates', result: 'advisory' },
      { name: 'website packages', result: 'clean' },
    ];
    assert.deepEqual(nightlyVerdictOf({ results }), {
      exitCode: 1,
      message: 'A known advisory is in: app crates. The audit could not run for: app packages.',
    });
  });
});

describe('classifyAudit', () => {
  it('reads exit 0 as clean', () => {
    assert.equal(classifyAudit({ status: 0, output: 'No known vulnerabilities found' }), 'clean');
  });

  it('reads a table with a count as an advisory', () => {
    assert.equal(
      classifyAudit({ status: 1, output: '2 vulnerabilities found\nSeverity: 1 high | 1 low' }),
      'advisory',
    );
    assert.equal(classifyAudit({ status: 1, output: '1 vulnerability found' }), 'advisory');
  });

  it('reads a registry failure as unavailable, not as an advisory', () => {
    assert.equal(
      classifyAudit({ status: 1, output: 'ERR_PNPM_AUDIT_BAD_RESPONSE The audit endpoint failed' }),
      'unavailable',
    );
  });

  it('reads a timeout as unavailable', () => {
    assert.equal(classifyAudit({ status: null, output: '', isTimedOut: true }), 'unavailable');
  });
});

describe('verdictOf', () => {
  it('fails only on an advisory', () => {
    assert.equal(verdictOf({ result: 'advisory' }).exitCode, 1);
    assert.equal(verdictOf({ result: 'clean' }).exitCode, 0);
    assert.equal(verdictOf({ result: 'unavailable' }).exitCode, 0);
  });

  it('says a timeout is a notice and an advisory an error', () => {
    assert.match(verdictOf({ result: 'unavailable' }).line, /^::notice /);
    assert.match(verdictOf({ result: 'advisory' }).line, /^::error /);
  });
});
