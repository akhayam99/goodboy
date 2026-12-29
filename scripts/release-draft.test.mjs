import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { macAssetsOf } from './release-draft.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { productName: product, version } = JSON.parse(
  readFileSync(join(root, 'apps/desktop/src-tauri/tauri.conf.json'), 'utf8'),
);
const TAG = `v${version}-rc.1`;
const REPO = 'acme/ledger-core';
const ARCHIVE_ID = 71;

const FAKE_GH = `#!${process.execPath}
const { appendFileSync, copyFileSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const folder = process.env.FAKE_GH_FOLDER;
const args = process.argv.slice(2);
const target = args.find((arg) => arg.includes('repos/')) ?? '';
const isUpload = target.startsWith('https://uploads.github.com/');
const isCreate = target.endsWith('/releases') && args.includes('POST');
const input = isCreate ? JSON.parse(readFileSync(0, 'utf8')) : null;
appendFileSync(join(folder, 'calls.jsonl'), JSON.stringify({ args, input }) + '\\n');
const state = JSON.parse(readFileSync(join(folder, 'state.json'), 'utf8'));
const answerOf = () => {
  if (args[0] === 'release' && args[1] === 'list') return state.releases;
  if (args[0] === 'release' && args[1] === 'view') return { databaseId: 5 };
  if (isCreate) return { id: 9 };
  if (isUpload) {
    const name = new URL(target).searchParams.get('name');
    if (name === 'latest.json') copyFileSync(args.at(-1), join(folder, 'latest.json'));
    return { id: name.endsWith('.app.tar.gz') ? ${ARCHIVE_ID} : 1 };
  }
  if (args.includes('DELETE')) return null;
  return state.assets;
};
const answer = answerOf();
if (answer !== null) process.stdout.write(JSON.stringify(answer));
`;

const runDraft = ({ releases, assets = [], hasBundles = true }) => {
  const folder = mkdtempSync(join(tmpdir(), 'release-draft-'));
  const bundles = join(folder, 'bundle');
  if (hasBundles) {
    mkdirSync(join(bundles, 'dmg'), { recursive: true });
    mkdirSync(join(bundles, 'macos'), { recursive: true });
    for (const { path } of Object.values(macAssetsOf({ folder: bundles, product, version }))) {
      writeFileSync(path, path.endsWith('.sig') ? 'c2lnbmF0dXJl' : 'bytes');
    }
  }
  writeFileSync(join(folder, 'state.json'), JSON.stringify({ releases, assets }));
  writeFileSync(join(folder, 'gh'), FAKE_GH);
  chmodSync(join(folder, 'gh'), 0o755);
  const result = spawnSync(process.execPath, [join(root, 'scripts/release-draft.mjs'), bundles], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${folder}${delimiter}${process.env.PATH}`,
      FAKE_GH_FOLDER: folder,
      GITHUB_REPOSITORY: REPO,
      GITHUB_REF_NAME: TAG,
      GITHUB_SHA: 'a'.repeat(40),
    },
  });
  const callsPath = join(folder, 'calls.jsonl');
  const calls = existsSync(callsPath)
    ? readFileSync(callsPath, 'utf8')
        .trim()
        .split('\n')
        .map((line) => JSON.parse(line))
    : [];
  return { ...result, folder, calls };
};

const uploadsOf = ({ calls }) =>
  calls
    .map(({ args }) => args.find((arg) => arg.startsWith('https://uploads.github.com/')))
    .filter((url) => url !== undefined)
    .map((url) => new URL(url));

const writesOf = ({ calls }) =>
  calls.filter(({ args }) => args.includes('POST') || args.includes('DELETE'));

describe('release draft', () => {
  it('creates a draft and uploads the four macOS files, latest.json last', () => {
    const run = runDraft({ releases: [{ tagName: 'v0.0.1', isDraft: false }] });
    assert.equal(run.status, 0, run.stderr);
    const { input } = run.calls.find((call) => call.input !== null);
    assert.equal(input.draft, true);
    assert.equal(input.prerelease, false);
    assert.equal(input.tag_name, TAG);
    assert.equal(input.name, `${product} ${TAG}`);
    assert.equal(input.target_commitish, 'a'.repeat(40));
    const uploads = uploadsOf(run);
    assert.deepEqual(
      uploads.map((url) => url.searchParams.get('name')),
      [
        `${product}_${version}_universal.dmg`,
        `${product}_${version}_universal.app.tar.gz`,
        `${product}_${version}_universal.app.tar.gz.sig`,
        'latest.json',
      ],
    );
    assert.ok(uploads.every((url) => url.pathname === `/repos/${REPO}/releases/9/assets`));
  });

  it('takes the windows files of an older build off the draft it finds', () => {
    const run = runDraft({
      releases: [{ tagName: TAG, isDraft: true }],
      assets: [
        { id: 31, name: `${product}_${version}_x64-setup.exe` },
        { id: 32, name: `${product}_${version}_x64-setup.exe.sig` },
        { id: 33, name: `${product}_${version}_amd64.deb` },
      ],
    });
    assert.equal(run.status, 0, run.stderr);
    const dropped = run.calls
      .filter(({ args }) => args.includes('DELETE'))
      .map(({ args }) => args.at(-1).split('/').at(-1));
    assert.deepEqual(dropped, ['31', '32']);
  });

  it('writes the manifest installed apps read', () => {
    const run = runDraft({ releases: [] });
    const manifest = JSON.parse(readFileSync(join(run.folder, 'latest.json'), 'utf8'));
    const { input } = run.calls.find((call) => call.input !== null);
    assert.deepEqual(Object.keys(manifest), ['version', 'notes', 'pub_date', 'platforms']);
    assert.equal(manifest.version, version);
    assert.equal(manifest.notes, input.body);
    assert.equal(new Date(manifest.pub_date).toISOString(), manifest.pub_date);
    assert.deepEqual(Object.keys(manifest.platforms), [
      'darwin-aarch64',
      'darwin-x86_64',
      'darwin-universal',
      'darwin-aarch64-app',
      'darwin-x86_64-app',
      'darwin-universal-app',
    ]);
    for (const platform of Object.values(manifest.platforms)) {
      assert.deepEqual(platform, {
        signature: 'c2lnbmF0dXJl',
        url: `https://github.com/${REPO}/releases/download/${TAG}/Goodboy_${version}_universal.app.tar.gz`,
      });
    }
  });

  it('reuses the draft on a second run and replaces only files of the same name', () => {
    const run = runDraft({
      releases: [{ tagName: TAG, isDraft: true }],
      assets: [
        { id: 21, name: 'latest.json' },
        { id: 22, name: `${product}_${version}_amd64.deb` },
      ],
    });
    assert.equal(run.status, 0, run.stderr);
    assert.ok(run.calls.every((call) => call.input === null));
    assert.ok(uploadsOf(run).every((url) => url.pathname.includes('/releases/5/')));
    assert.deepEqual(
      run.calls.filter(({ args }) => args.includes('DELETE')).map(({ args }) => args.at(-1)),
      [`repos/${REPO}/releases/assets/21`],
    );
  });

  it('writes nothing to a published release, a doubled one or from a half made bundle', () => {
    const published = runDraft({ releases: [{ tagName: TAG, isDraft: false }] });
    const doubled = runDraft({
      releases: [
        { tagName: TAG, isDraft: true },
        { tagName: TAG, isDraft: true },
      ],
    });
    const empty = runDraft({ releases: [], hasBundles: false });
    assert.match(published.stderr, /already published/);
    assert.match(doubled.stderr, /found 2/);
    assert.match(empty.stderr, /is missing, no draft was touched/);
    for (const run of [published, doubled, empty]) {
      assert.notEqual(run.status, 0);
      assert.deepEqual(writesOf(run), []);
    }
  });
});
