import { spawnSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const AUDIT_TIMEOUT_MS = 120_000;

const MAX_OUTPUT_BYTES = 64 * 1024 * 1024;
const ADVISORY_PATTERN = /\b\d+\s+vulnerabilit(?:y|ies)\s+found\b/i;

const APP_PACKAGES = { name: 'app packages', command: 'pnpm', args: ['audit', '--prod'] };

const crateTarget = ({ name, folder }) => ({
  name,
  command: 'cargo',
  args: ['audit', '--json', '--file', `${folder}/Cargo.lock`],
});

export const NIGHTLY_TARGETS = [
  APP_PACKAGES,
  {
    name: 'website packages',
    command: 'pnpm',
    args: ['audit', '--prod', '--dir', 'website', '--ignore-workspace'],
  },
  crateTarget({ name: 'app crates', folder: 'apps/desktop/src-tauri' }),
  crateTarget({
    name: 'speech helper crates',
    folder: 'apps/desktop/src-tauri/helpers/transcribe',
  }),
  crateTarget({
    name: 'reply voice helper crates',
    folder: 'apps/desktop/src-tauri/helpers/speak',
  }),
  crateTarget({
    name: 'goodboy mail crates',
    folder: 'apps/desktop/src-tauri/helpers/mail',
  }),
  crateTarget({
    name: 'goodboy mail messages crates',
    folder: 'apps/desktop/src-tauri/helpers/mail-wire',
  }),
];

export const classifyAudit = ({ status, output, isTimedOut = false }) => {
  if (isTimedOut) {
    return 'unavailable';
  }
  if (status === 0) {
    return 'clean';
  }
  return ADVISORY_PATTERN.test(output) ? 'advisory' : 'unavailable';
};

export const cratesAuditOf = ({ stdout }) => {
  try {
    const { vulnerabilities } = JSON.parse(stdout);
    if (typeof vulnerabilities?.found !== 'boolean') {
      return { result: 'unavailable', lines: [] };
    }
    const lines = (vulnerabilities.list ?? []).map(
      (entry) =>
        `${entry.package.name} ${entry.package.version}: ${entry.advisory.id} ${entry.advisory.title}`,
    );
    return { result: vulnerabilities.found ? 'advisory' : 'clean', lines };
  } catch {
    return { result: 'unavailable', lines: [] };
  }
};

export const verdictOf = ({ result }) => {
  if (result === 'advisory') {
    return {
      exitCode: 1,
      line: '::error title=pnpm audit::a production dependency has a known advisory',
    };
  }
  if (result === 'unavailable') {
    return {
      exitCode: 0,
      line: '::notice title=pnpm audit::the audit did not finish, so nothing was checked',
    };
  }
  return { exitCode: 0, line: 'pnpm audit: clean' };
};

export const nightlyVerdictOf = ({ results }) => {
  const namesWith = ({ result }) =>
    results
      .filter((entry) => entry.result === result)
      .map((entry) => entry.name)
      .join(', ');
  const advisories = namesWith({ result: 'advisory' });
  const unchecked = namesWith({ result: 'unavailable' });
  const parts = [
    advisories === '' ? '' : `A known advisory is in: ${advisories}.`,
    unchecked === '' ? '' : `The audit could not run for: ${unchecked}.`,
  ].filter((part) => part !== '');
  return { exitCode: parts.length === 0 ? 0 : 1, message: parts.join(' ') };
};

const runTarget = ({ target }) => {
  const run = spawnSync(target.command, target.args, {
    encoding: 'utf8',
    timeout: AUDIT_TIMEOUT_MS,
    maxBuffer: MAX_OUTPUT_BYTES,
  });
  const stdout = run.stdout ?? '';
  const stderr = run.stderr ?? '';
  if (target.command === 'cargo') {
    const { result, lines } = cratesAuditOf({ stdout });
    process.stdout.write(`${[stderr.trim(), ...lines].join('\n')}\n`);
    return result;
  }
  const output = `${stdout}${stderr}`;
  process.stdout.write(output);
  const isTimedOut = run.error?.code === 'ETIMEDOUT' || run.signal !== null;
  return classifyAudit({ status: run.status, output, isTimedOut });
};

const runNightly = () => {
  const results = NIGHTLY_TARGETS.map((target) => {
    console.log(`== ${target.name}`);
    const result = runTarget({ target });
    console.log(`${target.name}: ${result}`);
    return { name: target.name, result };
  });
  const { exitCode, message } = nightlyVerdictOf({ results });
  if (message !== '') {
    console.log(`::error title=nightly audit::${message}`);
  }
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `message=${message}\n`);
  }
  process.exit(exitCode);
};

const runPullRequest = () => {
  const { exitCode, line } = verdictOf({ result: runTarget({ target: APP_PACKAGES }) });
  console.log(line);
  process.exit(exitCode);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--nightly')) {
    runNightly();
  }
  runPullRequest();
}
