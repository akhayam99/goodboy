import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { windowsAssetsOf } from './release-windows.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { productName: product, version } = JSON.parse(
  readFileSync(join(root, 'apps/desktop/src-tauri/tauri.conf.json'), 'utf8'),
);
const TAG = `v${version}-rc.1`;
const REPO = 'acme/ledger-core';
const INSTALLER = `${product}_${version}_x64-setup.exe`;
const SIGNATURE = Buffer.from('untrusted comment: signature\nwindows\n').toString('base64');
const MAC = { signature: SIGNATURE, url: `https://github.com/${REPO}/ledger-core.app.tar.gz` };
const DRAFT = [{ tagName: TAG, isDraft: true }];

const listOf = ({ platforms = { 'darwin-aarch64': MAC }, of = version } = {}) =>
  JSON.stringify({ version: of, notes: 'Harborline', platforms }, null, 2);

const FAKE_GH = `#!${process.execPath}
const { appendFileSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const statePath = join(process.env.FAKE_GH_FOLDER, 'state.json');
const args = process.argv.slice(2);
const state = JSON.parse(readFileSync(statePath, 'utf8'));
const target = args.find((arg) => arg.includes('repos/')) ?? '';
const id = Number(target.split('/').at(-1));
const say = (text) => process.stdout.write(text);
const upload = () => {
  const name = new URL(target).searchParams.get('name');
  state.writes.push('put ' + name);
  const isRefused = state.refused.includes(state.writes.length);
  if (isRefused) return 1;
  const isCut = state.cut.includes(state.writes.length);
  const text = readFileSync(args.at(-1), 'utf8');
  state.assets.push({ id: 100 + state.writes.length, name, text: isCut ? text.slice(0, 40) : text });
  return 0;
};
const remove = () => {
  state.writes.push('delete ' + state.assets.find((asset) => asset.id === id).name);
  state.assets = state.assets.filter((asset) => asset.id !== id);
  return 0;
};
const list = () => {
  state.looks += 1;
  const isOut = state.looks > state.publishedAfter;
  say(JSON.stringify(state.releases.map((one) => (isOut ? { ...one, isDraft: false } : one))));
  return 0;
};
const answer = () => {
  if (args[0] === 'release' && args[1] === 'list') return list();
  if (args[0] === 'release' && args[1] === 'view') return say('{"databaseId":5}'), 0;
  if (target.startsWith('https://uploads.github.com/')) return upload();
  if (args.includes('DELETE')) return remove();
  if (Number.isInteger(id)) return say(state.assets.find((asset) => asset.id === id).text), 0;
  return say(JSON.stringify(state.assets.map(({ id, name }) => ({ id, name })))), 0;
};
const code = answer();
writeFileSync(statePath, JSON.stringify(state));
process.exitCode = code;
`;

const run = ({
  releases = DRAFT,
  assets = [{ id: 1, name: 'latest.json', text: listOf() }],
  refused = [],
  cut = [],
  publishedAfter = 99,
  isSigned = true,
}) => {
  const folder = mkdtempSync(join(tmpdir(), 'release-windows-'));
  const files = join(folder, 'windows');
  mkdirSync(files);
  const { installer, signature } = windowsAssetsOf({ folder: files, product, version });
  writeFileSync(installer.path, 'bytes');
  if (isSigned) {
    writeFileSync(signature.path, SIGNATURE);
  }
  const statePath = join(folder, 'state.json');
  const start = {
    releases,
    assets,
    refused,
    cut,
    publishedAfter,
    writes: [],
    looks: 0,
  };
  writeFileSync(statePath, JSON.stringify(start));
  writeFileSync(join(folder, 'gh'), FAKE_GH);
  chmodSync(join(folder, 'gh'), 0o755);
  const result = spawnSync(process.execPath, [join(root, 'scripts/release-windows.mjs'), files], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${folder}${delimiter}${process.env.PATH}`,
      FAKE_GH_FOLDER: folder,
      GITHUB_REPOSITORY: REPO,
      GITHUB_REF_NAME: TAG,
    },
  });
  const state = JSON.parse(readFileSync(statePath, 'utf8'));
  const textOf = (name) => state.assets.find((asset) => asset.name === name)?.text;
  const names = state.assets.map(({ name }) => name);
  return { ...result, names, writes: state.writes, list: textOf('latest.json') };
};

describe('the windows installer of a release', () => {
  it('joins the draft with its signature, and the update list comes last', () => {
    const { status, stderr, writes, list } = run({});
    assert.equal(status, 0, stderr);
    assert.deepEqual(writes, [
      `put ${INSTALLER}`,
      `put ${INSTALLER}.sig`,
      'delete latest.json',
      'put latest.json',
    ]);
    const entry = {
      signature: SIGNATURE,
      url: `https://github.com/${REPO}/releases/download/${TAG}/${INSTALLER}`,
    };
    assert.deepEqual(JSON.parse(list), {
      ...JSON.parse(listOf()),
      platforms: { 'darwin-aarch64': MAC, 'windows-x86_64': entry, 'windows-x86_64-nsis': entry },
    });
  });

  it('gives the same draft when it runs again', () => {
    const once = run({});
    const again = run({
      assets: [
        { id: 1, name: 'latest.json', text: once.list },
        { id: 2, name: INSTALLER, text: 'older' },
      ],
    });
    assert.equal(again.status, 0, again.stderr);
    assert.equal(again.list, once.list);
    assert.deepEqual(again.writes.slice(0, 4), [
      'delete latest.json',
      'put latest.json',
      `delete ${INSTALLER}`,
      `put ${INSTALLER}`,
    ]);
  });

  it('names no windows file while a second run changes them', () => {
    const once = run({});
    const again = run({
      assets: [
        { id: 1, name: 'latest.json', text: once.list },
        { id: 2, name: INSTALLER, text: 'older' },
      ],
      refused: [4, 5, 6],
    });
    assert.notEqual(again.status, 0);
    assert.equal(again.list, listOf());
  });

  it('puts the list of the mac back when the new one is refused or arrives cut', () => {
    for (const problem of [{ refused: [4, 5, 6, 7] }, { cut: [4] }]) {
      const { status, list } = run(problem);
      assert.notEqual(status, 0);
      assert.equal(list, listOf());
    }
  });

  it('goes on after one refused upload', () => {
    const { status, stderr, list } = run({ refused: [1, 4] });
    assert.equal(status, 0, stderr);
    assert.equal(list, run({}).list);
  });

  it('never touches a release that is published, missing or doubled', () => {
    const refusals = [
      [{ releases: [{ tagName: TAG, isDraft: false }] }, /already published/],
      [{ releases: [] }, /there is no draft/],
      [{ releases: [...DRAFT, ...DRAFT] }, /found 2/],
    ];
    for (const [release, reason] of refusals) {
      const { status, stderr, writes } = run(release);
      assert.notEqual(status, 0);
      assert.match(stderr, reason);
      assert.deepEqual(writes, []);
    }
  });

  it('leaves the update list alone when the release is published meanwhile', () => {
    const { status, stderr, writes, list } = run({ publishedAfter: 1 });
    assert.notEqual(status, 0);
    assert.match(stderr, /already published/);
    assert.deepEqual(writes, [`put ${INSTALLER}`, `put ${INSTALLER}.sig`]);
    assert.equal(list, listOf());
  });

  it('writes nothing without a signature, or with a list it can not trust', () => {
    const lists = [listOf({ of: '0.0.1' }), listOf({ platforms: {} }), 'cut'];
    const runs = [
      run({ isSigned: false }),
      run({ assets: [] }),
      ...lists.map((text) => run({ assets: [{ id: 1, name: 'latest.json', text }] })),
    ];
    for (const { status, writes } of runs) {
      assert.notEqual(status, 0);
      assert.deepEqual(writes, []);
    }
  });
});
