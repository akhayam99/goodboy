import { DESKTOP_SHARDS } from '../ci-changes.mjs';
import { LINT_PARTS } from '../lint-ts.mjs';

const proofsOf = ({ workflow, jobs }) =>
  Object.entries(jobs).map(([job, step]) => ({ workflow, job, step }));

const sharesOf = ({ name, count, step }) =>
  Object.fromEntries(
    Array.from({ length: count }, (_, index) => [`${name} ${index + 1}/${count}`, step]),
  );

export const TEST_PROOFS = proofsOf({
  workflow: 'ci.yml',
  jobs: {
    ...sharesOf({ name: 'desktop tests', count: DESKTOP_SHARDS, step: 'test' }),
    'packages tests': 'test packages',
    ...sharesOf({ name: 'a11y', count: 2, step: 'a11y' }),
  },
});

export const RELEASE_PROOFS = [
  ...TEST_PROOFS,
  ...proofsOf({
    workflow: 'ci.yml',
    jobs: {
      checks: 'build',
      ...sharesOf({ name: 'typed lint', count: LINT_PARTS, step: 'typed lint' }),
    },
  }),
  ...proofsOf({
    workflow: 'rust.yml',
    jobs: {
      'fmt + clippy + test': 'test',
      'speech helper fmt + clippy + test': 'engine compiles',
      'reply voice helper fmt + clippy + test': 'test',
    },
  }),
  ...proofsOf({
    workflow: 'macos-pr.yml',
    jobs: {
      'build + clippy + test (aarch64)': 'launch and wait for the first boot breadcrumb',
    },
  }),
  ...proofsOf({
    workflow: 'browser-tests.yml',
    jobs: {
      'chrome (demo walk)': 'press the app',
      'chrome (flows)': 'press the app',
      webkit: 'press the app',
    },
  }),
  ...proofsOf({
    workflow: 'app-smoke.yml',
    jobs: { 'real app, real backend': 'first run to the reply of a turn' },
  }),
  ...proofsOf({ workflow: 'linux-build.yml', jobs: { 'appimage + deb + rpm': 'build bundles' } }),
  ...proofsOf({ workflow: 'website.yml', jobs: { 'website build': 'check pages' } }),
  ...proofsOf({
    workflow: 'perf.yml',
    jobs: { 'perf tests': 'perf tests', 'bundle weight': 'check the bundle budget' },
  }),
  ...proofsOf({
    workflow: 'time-zones.yml',
    jobs: {
      'scene tests in Pacific/Pago_Pago': 'test',
      'scene tests in before-midnight': 'test',
      'scene tests in after-midnight': 'test',
    },
  }),
  ...proofsOf({
    workflow: 'scenes.yml',
    jobs: sharesOf({
      name: 'scene measures',
      count: 4,
      step: 'the layout measures ran to the end',
    }),
  }),
];

export const ADVISORY_PROOFS = proofsOf({
  workflow: 'windows.yml',
  jobs: {
    'windows clippy': 'clippy',
    'windows tests (worktrees)': 'every rust test of this part',
    'windows tests (history)': 'every rust test of this part',
    'windows tests (the rest)': 'every rust test of this part',
    'windows page tests': 'page paths, platform and permissions',
    'windows installer': 'install it, start it, remove it',
  },
});
