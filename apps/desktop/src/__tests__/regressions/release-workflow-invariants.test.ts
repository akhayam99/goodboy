// @vitest-environment node
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const DESKTOP_SRC = join(__dirname, '..', '..');
const REPO_ROOT = join(DESKTOP_SRC, '..', '..', '..');
const RELEASE_WORKFLOW = join(REPO_ROOT, '.github', 'workflows', 'release.yml');
const HOMEBREW_WORKFLOW = join(REPO_ROOT, '.github', 'workflows', 'homebrew.yml');
const RELEASE_CACHE_WORKFLOW = join(REPO_ROOT, '.github', 'workflows', 'release-cache.yml');
const DRAFT_SCRIPT = join(REPO_ROOT, 'scripts', 'release-draft.mjs');
const WINDOWS_SCRIPT = join(REPO_ROOT, 'scripts', 'release-windows.mjs');
const GITHUB_SCRIPT = join(REPO_ROOT, 'scripts', 'lib', 'githubRelease.mjs');
const TAURI_CONFIG = join(DESKTOP_SRC, '..', 'src-tauri', 'tauri.conf.json');

const SIGNING_SECRETS = [
  'APPLE_CERTIFICATE',
  'APPLE_CERTIFICATE_PASSWORD',
  'APPLE_ID',
  'APPLE_PASSWORD',
  'APPLE_SIGNING_IDENTITY',
  'APPLE_TEAM_ID',
  'TAURI_SIGNING_PRIVATE_KEY',
  'TAURI_SIGNING_PRIVATE_KEY_PASSWORD',
];

const stripComments = (block: string): string =>
  block
    .split('\n')
    .map((line) => line.replace(/(^|\s)#.*$/, '$1'))
    .join('\n');

const splitAtJobs = (content: string): { header: string; jobs: string } => {
  const lines = stripComments(content).split('\n');
  const index = lines.findIndex((line) => /^jobs:\s*$/.test(line));
  if (index === -1) {
    throw new Error('workflow has no top-level "jobs:" key anymore. Update this guard.');
  }
  return {
    header: lines.slice(0, index).join('\n'),
    jobs: lines.slice(index + 1).join('\n'),
  };
};

const extractJobBlocks = (jobs: string): Map<string, string> => {
  const lines = jobs.split('\n');
  const headers: Array<{ name: string; index: number }> = [];
  lines.forEach((line, index) => {
    const match = /^ {2}([a-zA-Z0-9_-]+):\s*$/.exec(line);
    if (match?.[1] != null) {
      headers.push({ name: match[1], index });
    }
  });
  const blocks = new Map<string, string>();
  headers.forEach((header, i) => {
    const end = headers[i + 1]?.index ?? lines.length;
    blocks.set(header.name, lines.slice(header.index, end).join('\n'));
  });
  return blocks;
};

const jobBlock = (blocks: Map<string, string>, name: string): string => {
  const block = blocks.get(name);
  if (block == null) {
    throw new Error(`release.yml has no top-level "${name}:" job anymore. Update this guard.`);
  }
  return block;
};

type StepBlockParams = {
  block: string;
  name: string;
};

const stepBlock = ({ block, name }: StepBlockParams): string => {
  const lines = block.split('\n');
  const starts = lines.flatMap((line, index) => (/^\s*- name:/.test(line) ? [index] : []));
  const at = starts.findIndex((index) => lines[index]?.trim() === `- name: ${name}`);
  if (at === -1) {
    throw new Error(`workflow has no step named "${name}" anymore. Update this guard.`);
  }
  const end = starts[at + 1] ?? lines.length;
  return lines.slice(starts[at], end).join('\n');
};

const secretsIn = (block: string): string[] =>
  [...new Set([...block.matchAll(/secrets\.([A-Z0-9_]+)/g)].map((match) => match[1] ?? ''))].sort();

const contentsPermission = (block: string): string | null => {
  const lines = block.split('\n');
  const inline = lines.map((line) => /^\s*permissions:\s*(\S.*)$/.exec(line)?.[1]).find(Boolean);
  if (inline != null) {
    return inline.trim();
  }
  const start = lines.findIndex((line) => /^\s*permissions:\s*$/.test(line));
  if (start === -1) {
    return null;
  }
  const indent = /^\s*/.exec(lines[start] ?? '')?.[0].length ?? 0;
  for (const line of lines.slice(start + 1)) {
    const lead = /^\s*/.exec(line)?.[0].length ?? 0;
    if (line.trim() !== '' && lead <= indent) {
      return 'none';
    }
    const match = /^\s*contents:\s*(\S+)\s*$/.exec(line);
    if (match?.[1] != null) {
      return match[1];
    }
  }
  return 'none';
};

const canWrite = (permission: string): boolean =>
  permission === 'write' || permission === 'write-all';

const parseNeeds = (block: string): string[] => {
  const lines = block.split('\n');
  const index = lines.findIndex((line) => /^\s*needs:/.test(line));
  if (index === -1) {
    return [];
  }
  const rest = (lines[index] ?? '').replace(/^\s*needs:\s*/, '').trim();
  if (rest.startsWith('[')) {
    return rest
      .replace(/^\[|\]$/g, '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
      .sort();
  }
  if (rest !== '') {
    return [rest];
  }
  const items: string[] = [];
  for (const line of lines.slice(index + 1)) {
    const match = /^\s+-\s*(\S+)\s*$/.exec(line);
    if (match?.[1] == null) {
      break;
    }
    items.push(match[1]);
  }
  return items.sort();
};

const countMatches = (text: string, pattern: RegExp): number =>
  text.match(new RegExp(pattern.source, `${pattern.flags.replace('g', '')}g`))?.length ?? 0;

describe('release workflow guardrails', () => {
  const content = readFileSync(RELEASE_WORKFLOW, 'utf8');
  const { header, jobs } = splitAtJobs(content);
  const blocks = extractJobBlocks(jobs);
  const build = jobBlock(blocks, 'build');
  const sign = jobBlock(blocks, 'sign');
  const linux = jobBlock(blocks, 'linux');
  const attach = jobBlock(blocks, 'attach');
  const windows = jobBlock(blocks, 'windows');
  const windowsAttach = jobBlock(blocks, 'windows-attach');
  const workflow = stripComments(content);

  const effectiveContents = (block: string): string =>
    contentsPermission(block) ?? contentsPermission(header) ?? 'write';

  it('has exactly the proof, build, sign, linux, attach, two windows and ready jobs', () => {
    expect([...blocks.keys()].sort()).toEqual([
      'attach',
      'build',
      'linux',
      'proof',
      'ready',
      'sign',
      'windows',
      'windows-attach',
    ]);
  });

  it('builds nothing before every check is proved green on the tree of the tag', () => {
    const proof = jobBlock(blocks, 'proof');
    expect(parseNeeds(proof)).toEqual([]);
    expect(parseNeeds(windows)).toEqual(['proof']);
    expect(/node scripts\/tree-proof\.mjs --release\s*$/m.test(proof)).toBe(true);
    expect(/continue-on-error|:\s*write|\bsecrets\b/.test(proof)).toBe(false);
    for (const [name, block] of blocks) {
      expect(/always\(\)/.test(block), `${name} must stop when the proof fails`).toBe(false);
    }
  });

  it('builds with no secret, no token and no write scope', () => {
    expect(/\bsecrets\b|github\.token|toJSON\(/.test(build)).toBe(false);
    expect(/^ {4}environment:/m.test(build), 'an environment could bring secrets').toBe(false);
    expect(contentsPermission(build)).toBe('read');
    expect(/:\s*write/.test(build)).toBe(false);
    expect(
      /tauri build --target universal-apple-darwin --bundles app --no-sign\s*$/m.test(build),
    ).toBe(true);
    expect(/GOODBOY_BUILD_SHA:\s*\$\{\{\s*github\.sha\s*\}\}/.test(build)).toBe(true);
  });

  it('compiles and installs nothing in sign', () => {
    expect(/\b(pnpm|npm|npx|yarn|corepack|vite|turbo)\b/.test(sign)).toBe(false);
    expect(/\bcargo\b|\brustc\b/.test(sign)).toBe(false);
    expect(/tauri(\.js"?)? build\b/.test(sign)).toBe(false);
    expect(/actions\/cache/.test(sign), 'a cache could bring files of another job').toBe(false);
    expect(/package-manager-cache:\s*false/.test(sign)).toBe(true);
    expect(countMatches(sign, /tauri\.js" bundle /)).toBe(1);
  });

  it('has no bundle hook that would run next to the keys', () => {
    const config: unknown = JSON.parse(readFileSync(TAURI_CONFIG, 'utf8'));
    expect(config).toHaveProperty('build.beforeBuildCommand');
    expect(config).not.toHaveProperty('build.beforeBundleCommand');
  });

  it('hands the unsigned app to sign as a tar and checks its digest before it is opened', () => {
    expect(parseNeeds(sign)).toEqual(['build']);
    expect(/^ {6}sha256:\s*\$\{\{\s*steps\.pack\.outputs\.sha256\s*\}\}\s*$/m.test(build)).toBe(
      true,
    );
    const upload = stepBlock({ block: build, name: 'upload the unsigned app' });
    expect(/name:\s*goodboy-unsigned-app\s*$/m.test(upload)).toBe(true);
    expect(/goodboy-unsigned\.tar\.gz\s*$/m.test(upload)).toBe(true);
    expect(/retention-days:\s*30\s*$/m.test(upload), 'sign can run again for 30 days').toBe(true);
    const check = stepBlock({ block: sign, name: 'check the digest' });
    expect(/DIGEST:\s*\$\{\{\s*needs\.build\.outputs\.sha256\s*\}\}/.test(check)).toBe(true);
    expect(/\[ -z "\$DIGEST" \] \|\| \[ "\$actual" != "\$DIGEST" \]/.test(check)).toBe(true);
    expect(sign.indexOf('- name: check the digest')).toBeLessThan(sign.indexOf('tar -xzf'));
  });

  it('gives each secret only to the step of sign that needs it', () => {
    const holders = [...sign.matchAll(/- name: (.+)$/gm)]
      .map((match) => match[1] ?? '')
      .map((name) => [name, secretsIn(stepBlock({ block: sign, name }))] as const)
      .filter(([, secrets]) => secrets.length > 0);
    expect(holders).toEqual([
      [
        'sign the helpers',
        ['APPLE_CERTIFICATE', 'APPLE_CERTIFICATE_PASSWORD', 'APPLE_SIGNING_IDENTITY'],
      ],
      ['bundle, sign and notarize', SIGNING_SECRETS],
      ['write the draft release', ['GITHUB_TOKEN']],
    ]);
    const head = sign.slice(0, sign.indexOf('- name:'));
    expect(secretsIn(head), 'no secret for the whole job').toEqual([]);
    expect(/^ {4}environment:\s*release\s*$/m.test(head)).toBe(true);
  });

  it('signs the helpers first and checks the result before it writes a draft', () => {
    const order = [
      'fetch the tauri cli of the lock file',
      'sign the helpers',
      'bundle, sign and notarize',
      'check the signature and the ticket',
      'check that only goodboy mail may talk to mail',
      'write the draft release',
    ].map((name) => sign.indexOf(`- name: ${name}\n`));
    expect(order.every((at) => at > -1)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    const helpers = stepBlock({ block: sign, name: 'sign the helpers' });
    expect(/no signing certificate[^\n]*\n\s*exit 1/.test(helpers)).toBe(true);
    expect(/codesign --force --timestamp --options runtime/.test(helpers)).toBe(true);
    const check = stepBlock({ block: sign, name: 'check the signature and the ticket' });
    expect(/certificate leaf\[subject\.OU\] = "M3R9H4QX65"/.test(check)).toBe(true);
    expect(/codesign --verify --deep --strict/.test(check)).toBe(true);
    expect(/xcrun stapler validate/.test(check)).toBe(true);
  });

  it('gives the right to control other apps to Goodboy Mail and to nothing else', () => {
    const tauri = join(DESKTOP_SRC, '..', 'src-tauri');
    const right = 'com.apple.security.automation.apple-events';
    const app = readFileSync(join(tauri, 'Entitlements.plist'), 'utf8');
    expect(app).not.toContain('apple-events');
    expect(readFileSync(join(tauri, 'Info.plist'), 'utf8')).not.toContain('NSAppleEvents');
    const mail = readFileSync(join(tauri, 'helpers/mail/bundle/Entitlements.plist'), 'utf8');
    expect([...mail.matchAll(/<key>([^<]+)<\/key>/g)].map((match) => match[1])).toEqual([right]);
    const config: unknown = JSON.parse(readFileSync(TAURI_CONFIG, 'utf8'));
    expect(config).toHaveProperty('bundle.macOS.files');
    expect(config).toHaveProperty('bundle.macOS.entitlements', './Entitlements.plist');
    expect(readFileSync(TAURI_CONFIG, 'utf8')).toContain(
      '"Helpers/Goodboy Mail.app": "helpers/mail/dist/Goodboy Mail.app"',
    );
    const signing = stepBlock({ block: sign, name: 'sign the helpers' });
    expect(countMatches(signing, /--entitlements/)).toBe(1);
    expect(signing).toContain(
      '--entitlements apps/desktop/src-tauri/helpers/mail/bundle/Entitlements.plist',
    );
    const check = stepBlock({
      block: sign,
      name: 'check that only goodboy mail may talk to mail',
    });
    expect(check).toContain('identifier "com.goodboy.desktop.mail"');
    expect(check).toContain(`{"${right}":true}`);
    expect(check).toContain('find "$app/Contents" -type f -perm +111');
    expect(countMatches(check, /exit 1/)).toBe(2);
  });

  it('restores the keychain search list on exit with every path kept whole', () => {
    const trapAt = sign.indexOf('trap restore_keychains EXIT');
    const createAt = sign.indexOf('security create-keychain');
    expect(trapAt, 'the signing step sets an EXIT trap').toBeGreaterThan(-1);
    expect(trapAt, 'the trap is set before the keychain exists').toBeLessThan(createAt);
    expect(/\$previous_keychains\b/.test(sign), 'the list expands only as a quoted array').toBe(
      false,
    );
    expect(/list-keychains[^\n]*-s \$/.test(sign), 'no unquoted search list').toBe(false);
  });

  it('never publishes a release, only drafts', () => {
    const script = readFileSync(DRAFT_SCRIPT, 'utf8');
    expect(countMatches(script, /\bdraft:\s*true\b/), 'the script creates a draft').toBe(1);
    expect(/\bdraft:(?!\s*true\b)/.test(script), 'and never anything else').toBe(false);
    for (const path of [DRAFT_SCRIPT, WINDOWS_SCRIPT, GITHUB_SCRIPT]) {
      const text = readFileSync(path, 'utf8');
      expect(/PATCH|'(edit|create|delete)'|make_latest/.test(text), path).toBe(false);
    }
    for (const path of [WINDOWS_SCRIPT, GITHUB_SCRIPT]) {
      expect(readFileSync(path, 'utf8'), 'only sign creates').not.toMatch(/\bdraft:/);
    }
    expect(/--draft(=|\s+)false/.test(workflow), 'no gh call may un-draft a release').toBe(false);
    expect(/gh release (edit|create|delete)/.test(workflow), 'no gh call may publish').toBe(false);
    expect(/--latest/.test(workflow), 'no gh call may mark a release latest').toBe(false);
  });

  it('lets only sign create the release, and only windows-attach add to latest.json', () => {
    expect(countMatches(workflow, /scripts\/release-draft\.mjs/)).toBe(1);
    expect(/scripts\/release-draft\.mjs/.test(sign)).toBe(true);
    for (const [name, block] of [
      ['build', build],
      ['linux', linux],
      ['attach', attach],
      ['windows', windows],
    ] as const) {
      expect(/TAURI_SIGNING/.test(block), `${name} must not hold updater signing keys`).toBe(false);
      expect(/APPLE_/.test(block), `${name} must not hold apple signing secrets`).toBe(false);
    }
    expect(/latest\.json/.test(linux), 'linux must not touch latest.json').toBe(false);
    expect(countMatches(workflow, /scripts\/release-windows\.mjs/)).toBe(1);
    expect(/scripts\/release-windows\.mjs/.test(windowsAttach)).toBe(true);
    expect(/APPLE_/.test(windowsAttach), 'no apple secret near windows').toBe(false);
  });

  it('lets attach upload only the three linux bundles and nothing else', () => {
    const upload = stepBlock({ block: attach, name: 'attach linux bundles' });
    expect(/gh release upload/.test(workflow), 'no upload through the tag lookup').toBe(false);
    expect(countMatches(workflow, /--method POST/), 'exactly one upload call').toBe(1);
    expect(
      /--method POST "https:\/\/uploads\.github\.com\/repos\/\$GITHUB_REPOSITORY\/releases\/\$RELEASE_ID\/assets\?name=/.test(
        upload,
      ),
      'the upload goes to the release id',
    ).toBe(true);
    expect(/RELEASE_ID:\s*\$\{\{\s*steps\.draft\.outputs\.id\s*\}\}/.test(upload)).toBe(true);
    const find = /find linux-bundles -type f \\\(([^\n]*?)\\\) -print0/.exec(upload);
    expect(find, 'the upload must be fed by find over linux-bundles').not.toBeNull();
    const names = [...(find?.[1] ?? '').matchAll(/-name '([^']+)'/g)].map((match) => match[1]);
    expect(names.sort()).toEqual(['*.AppImage', '*.deb', '*.rpm']);
  });

  it('replaces an asset of the same name before it uploads', () => {
    const upload = stepBlock({ block: attach, name: 'attach linux bundles' });
    const listAt = upload.indexOf('releases/$RELEASE_ID/assets?per_page=100');
    const deleteAt = upload.indexOf(
      '--method DELETE "repos/$GITHUB_REPOSITORY/releases/assets/$old_id"',
    );
    const postAt = upload.indexOf('--method POST');
    expect(listAt, 'existing assets are listed by release id').toBeGreaterThan(-1);
    expect(deleteAt, 'a same-named asset is deleted').toBeGreaterThan(listAt);
    expect(postAt, 'the upload comes after the delete').toBeGreaterThan(deleteAt);
    expect(/select\(\.name == env\.ASSET_NAME\)/.test(upload)).toBe(true);
    expect(/set -euo pipefail/.test(upload)).toBe(true);
  });

  it('makes attach refuse a missing, duplicate or already published release', () => {
    const find = stepBlock({ block: attach, name: 'find the draft' });
    expect(
      /gh release view "\$TAG" --repo "\$GITHUB_REPOSITORY" --json databaseId,isDraft/.test(find),
      'attach must read the draft by tag with gh release view',
    ).toBe(true);
    expect(
      /could not read the release for \$TAG/.test(find),
      'attach must name an unreadable release',
    ).toBe(true);
    expect(
      /\[ "\$\{release#\* \}" != "true" \]/.test(find),
      'attach must require the release to be a draft',
    ).toBe(true);
    expect(/echo "id=\$\{release% \*\}" >> "\$GITHUB_OUTPUT"/.test(find)).toBe(true);
    expect(/set -euo pipefail/.test(find)).toBe(true);
  });

  it('counts the releases of the tag without the REST list and needs exactly one', () => {
    const find = stepBlock({ block: attach, name: 'find the draft' });
    expect(
      /gh release list --repo "\$GITHUB_REPOSITORY" --limit 1000 --json tagName --jq '\[\.\[\] \| select\(\.tagName == env\.TAG\)\] \| length'/.test(
        find,
      ),
      'the count reads tag names through gh release list',
    ).toBe(true);
    expect(
      /\[ "\$count" != "1" \]; then *\n *echo "expected exactly one release for \$TAG/.test(find),
      'attach must require exactly one release',
    ).toBe(true);
    expect(find.indexOf('gh release list')).toBeLessThan(find.indexOf('gh release view'));
  });

  it('never finds the draft through the paginated release list', () => {
    expect(/--paginate/.test(attach), 'the list does not return every draft').toBe(false);
    expect(/gh api "repos\/\$GITHUB_REPOSITORY\/releases"/.test(attach)).toBe(false);
    expect(/select\(\.tag_name/.test(attach)).toBe(false);
  });

  it('never signs linux bundles', () => {
    expect(
      /tauri build --bundles appimage,deb,rpm --no-sign\s*$/m.test(linux),
      'linux job must build appimage,deb,rpm with --no-sign',
    ).toBe(true);
    expect(/secrets\./.test(linux), 'linux job must not read any secret').toBe(false);
  });

  it('builds linux in parallel with macos and hands its bundles to attach by artifact', () => {
    expect(parseNeeds(build)).toEqual(['proof']);
    expect(parseNeeds(linux)).toEqual(['proof']);
    expect(/^\s*name:\s*goodboy-linux-bundles\s*$/m.test(linux)).toBe(true);
    expect(/if-no-files-found:\s*error/.test(linux)).toBe(true);
    expect(/^\s*name:\s*goodboy-linux-bundles\s*$/m.test(attach)).toBe(true);
  });

  it('makes attach wait for both platform jobs', () => {
    expect(parseNeeds(attach)).toEqual(['linux', 'sign']);
  });

  it('gives contents: write only to the jobs that write the draft', () => {
    expect(contentsPermission(header)).toBe('read');
    const writers = [...blocks.entries()]
      .filter(([, block]) => canWrite(effectiveContents(block)))
      .map(([name]) => name)
      .sort();
    expect(writers).toEqual(['attach', 'sign', 'windows-attach']);
    expect(contentsPermission(attach)).toBe('write');
    expect(contentsPermission(linux)).toBe('read');
    expect(/:\s*write/.test(linux), 'linux must not request any write scope').toBe(false);
  });

  it('exposes attach to the github token only', () => {
    const secrets = [...attach.matchAll(/secrets\.([A-Z0-9_]+)/g)].map((match) => match[1]);
    expect(secrets.length).toBeGreaterThan(0);
    expect(secrets.every((secret) => secret === 'GITHUB_TOKEN')).toBe(true);
  });

  it('runs the tauri cli of the lock file and no action that builds for us', () => {
    expect(/tauri-apps\/tauri-action/.test(workflow)).toBe(false);
    const fetchCli = stepBlock({ block: sign, name: 'fetch the tauri cli of the lock file' });
    expect(/node scripts\/fetch-tauri-cli\.mjs "\$RUNNER_TEMP\/tauri-cli"/.test(fetchCli)).toBe(
      true,
    );
    expect(
      sign.includes('node "$RUNNER_TEMP/tauri-cli/node_modules/@tauri-apps/cli/tauri.js" bundle'),
    ).toBe(true);
  });
});

describe('the windows jobs of a release', () => {
  const { jobs } = splitAtJobs(readFileSync(RELEASE_WORKFLOW, 'utf8'));
  const blocks = extractJobBlocks(jobs);
  const windows = jobBlock(blocks, 'windows');
  const windowsAttach = jobBlock(blocks, 'windows-attach');

  type IsInOrderParams = {
    block: string;
    names: readonly string[];
  };

  const isInOrder = ({ block, names }: IsInOrderParams): boolean => {
    const places = names.map((name) => block.indexOf(`- name: ${name}\n`));
    return places.every((place, index) => place > (places[index - 1] ?? -1));
  };

  it('can fail or be slow and stop nothing', () => {
    for (const block of [windows, windowsAttach]) {
      expect(/^ {4}continue-on-error: true$/m.test(block)).toBe(true);
    }
    for (const name of ['build', 'sign', 'linux', 'attach']) {
      expect(parseNeeds(jobBlock(blocks, name)).join(' ')).not.toContain('windows');
    }
    expect(parseNeeds(windows)).toEqual(['proof']);
    for (const name of ['install', 'build the installer', 'install it, start it, remove it']) {
      expect(stepBlock({ block: windows, name }), name).toMatch(/^ {8}timeout-minutes: \d+$/m);
    }
  });

  it('builds with no secret, no token and no write scope', () => {
    expect(/\bsecrets\b|github\.token|toJSON\(/.test(windows)).toBe(false);
    expect(/^ {4}environment:/m.test(windows), 'an environment could bring secrets').toBe(false);
    expect(contentsPermission(windows)).toBe('read');
    expect(/:\s*write/.test(windows)).toBe(false);
    expect(/tauri build --bundles nsis --no-sign -- --locked\s*$/m.test(windows)).toBe(true);
    expect(/GOODBOY_BUILD_SHA:\s*\$\{\{\s*github\.sha\s*\}\}/.test(windows)).toBe(true);
  });

  it('reads the draft again after windows changed it, and a lost list turns the run red', () => {
    const add = 'add the installer and its update entry to the draft';
    expect(
      isInOrder({ block: windowsAttach, names: ['say that the draft changes from here', add] }),
    ).toBe(true);
    const step = stepBlock({ block: windowsAttach, name: add });
    const places = ['release-windows.mjs', 'release-ready.mjs', 'whole=yes', 'exit "$added"'].map(
      (part) => step.indexOf(part),
    );
    expect(places.every((place, index) => place > (places[index - 1] ?? -1))).toBe(true);
    const ready = jobBlock(blocks, 'ready');
    expect(parseNeeds(ready)).toEqual(['attach', 'windows-attach']);
    expect(ready).toContain("if: ${{ !cancelled() && needs.attach.result == 'success' }}");
    expect(ready).toContain('permissions: {}');
    expect(ready).not.toContain('continue-on-error');
    expect(secretsIn(ready)).toEqual([]);
  });

  it('ends the run of an older commit when its tag moves', () => {
    expect(readFileSync(RELEASE_WORKFLOW, 'utf8')).toMatch(
      /^concurrency:\n {2}group: release-\$\{\{ github\.ref \}\}\n {2}cancel-in-progress: true$/m,
    );
  });

  it('names the digest only after the installer was started and handed over', () => {
    const names = [
      'build the installer',
      'check there is one installer',
      'install it, start it, remove it',
      'upload the installer',
      'name the installer that was proven',
    ];
    expect(isInOrder({ block: windows, names })).toBe(true);
    expect(windows).toMatch(/^ {6}sha256:\s*\$\{\{\s*steps\.proven\.outputs\.sha256\s*\}\}\s*$/m);
    expect(countMatches(windows, /GITHUB_OUTPUT/)).toBe(1);
  });

  it('touches the draft only when mac and linux are on it and the digest is there', () => {
    expect(parseNeeds(windowsAttach)).toEqual(['attach', 'windows']);
    expect(windowsAttach).toContain("if: ${{ needs.windows.outputs.sha256 != '' }}");
    expect(/always\(\)|cancelled\(\)|failure\(\)/.test(windowsAttach)).toBe(false);
    const check = stepBlock({ block: windowsAttach, name: 'check the digest' });
    expect(/DIGEST:\s*\$\{\{\s*needs\.windows\.outputs\.sha256\s*\}\}/.test(check)).toBe(true);
    expect(/\[ -z "\$DIGEST" \] \|\| \[ "\$actual" != "\$DIGEST" \]/.test(check)).toBe(true);
    const names = [
      'check the digest',
      'fetch the tauri cli of the lock file',
      'sign the update',
      'add the installer and its update entry to the draft',
    ];
    expect(isInOrder({ block: windowsAttach, names })).toBe(true);
  });

  it('signs beside no other code, and gives each secret to one step', () => {
    expect(/\b(pnpm|npm|npx|yarn|vite|turbo|cargo|rustc)\b/.test(windowsAttach)).toBe(false);
    expect(/actions\/cache/.test(windowsAttach)).toBe(false);
    expect(/package-manager-cache:\s*false/.test(windowsAttach)).toBe(true);
    const holders = [...windowsAttach.matchAll(/- name: (.+)$/gm)]
      .map((match) => match[1] ?? '')
      .map((name) => [name, secretsIn(stepBlock({ block: windowsAttach, name }))] as const)
      .filter(([, secrets]) => secrets.length > 0);
    expect(holders).toEqual([
      ['sign the update', ['TAURI_SIGNING_PRIVATE_KEY', 'TAURI_SIGNING_PRIVATE_KEY_PASSWORD']],
      ['add the installer and its update entry to the draft', ['GITHUB_TOKEN']],
    ]);
    expect(secretsIn(windowsAttach.slice(0, windowsAttach.indexOf('- name:')))).toEqual([]);
  });
});

describe('homebrew workflow guardrails', () => {
  const content = readFileSync(HOMEBREW_WORKFLOW, 'utf8');
  const workflow = stripComments(content);
  const { header, jobs } = splitAtJobs(content);

  it('runs on a published release and by hand', () => {
    expect(/^ {2}release:\s*$/m.test(header)).toBe(true);
    expect(/^ {4}types:\s*\[\s*released\s*\]\s*$/m.test(header)).toBe(true);
    expect(/^ {2}workflow_dispatch:\s*$/m.test(header), 'manual run').toBe(true);
  });

  it('asks the manual run for a required tag input', () => {
    const input = /^ {6}tag:\s*\n((?: {8}\S[^\n]*\n)+)/m.exec(header);
    expect(input, 'workflow_dispatch must declare a tag input').not.toBeNull();
    expect(/^ {8}required:\s*true\s*$/m.test(input?.[1] ?? '')).toBe(true);
  });

  it('takes the tag from the release event or the input', () => {
    expect(
      /TAG:\s*\$\{\{\s*github\.event\.release\.tag_name \|\| inputs\.tag\s*\}\}/.test(jobs),
    ).toBe(true);
    expect(/\$\{\{\s*inputs\.tag\s*\}\}/.test(jobs.replace(/TAG:[^\n]*\n/, ''))).toBe(false);
  });

  it('keeps read-only permissions and no write scope', () => {
    expect(/^permissions: *\n +contents: *read *$/m.test(header)).toBe(true);
    expect(/contents:\s*write/.test(workflow)).toBe(false);
  });

  it('validates the whole tag shape before it is used', () => {
    const resolve = stepBlock({ block: jobs, name: 'resolve version and sha256' });
    const checkAt = resolve.indexOf('[[ "$TAG" =~ ^v[0-9]+(\\.[0-9]+)+$ ]]');
    const useAt = resolve.indexOf('gh release download "$TAG"');
    expect(checkAt, 'the tag shape is matched on the whole string').toBeGreaterThan(-1);
    expect(useAt, 'the dmg is downloaded by tag').toBeGreaterThan(-1);
    expect(checkAt).toBeLessThan(useAt);
    expect(/grep -qE/.test(resolve), 'grep matches per line').toBe(false);
    expect(/set -euo pipefail/.test(resolve)).toBe(true);
  });

  it('refuses a tag whose release is not published', () => {
    const resolve = stepBlock({ block: jobs, name: 'resolve version and sha256' });
    const shapeAt = resolve.indexOf('[[ "$TAG" =~');
    const draftAt = resolve.indexOf(
      'gh release view "$TAG" --repo "$GITHUB_REPOSITORY" --json isDraft --jq .isDraft',
    );
    const useAt = resolve.indexOf('gh release download "$TAG"');
    expect(draftAt, 'the draft flag is read after the shape check').toBeGreaterThan(shapeAt);
    expect(draftAt, 'and before the download').toBeLessThan(useAt);
    expect(/\[ "\$is_draft" != "false" \]/.test(resolve), 'only false passes').toBe(true);
  });

  it('writes the hash only after our signature and the stapled ticket are checked', () => {
    const verify = jobBlock(extractJobBlocks(jobs), 'verify');
    const signedAt = verify.indexOf('codesign --verify --deep --strict');
    const stapledAt = verify.indexOf('xcrun stapler validate "$app"');
    const hashAt = verify.indexOf('echo "sha256=$sha" >> "$GITHUB_OUTPUT"');
    expect(/^ {4}runs-on: macos-/m.test(verify)).toBe(true);
    expect(/certificate leaf\[subject\.OU\] = "M3R9H4QX65"/.test(verify)).toBe(true);
    expect(signedAt).toBeGreaterThan(verify.indexOf('gh release download "$TAG"'));
    expect(stapledAt).toBeGreaterThan(signedAt);
    expect(hashAt).toBeGreaterThan(stapledAt);
  });

  it('bumps the cask on linux with the checked hash and never downloads the dmg again', () => {
    const bump = jobBlock(extractJobBlocks(jobs), 'bump');
    expect(parseNeeds(bump)).toEqual(['verify']);
    expect(/^ {4}runs-on: ubuntu-/m.test(bump)).toBe(true);
    expect(/SHA256: \$\{\{ needs\.verify\.outputs\.sha256 \}\}/.test(bump)).toBe(true);
    expect(/gh release|shasum/.test(bump)).toBe(false);
  });

  it('hands outputs to a run block through env, never inline', () => {
    const inline = jobs.replace(/^\s+[A-Za-z0-9_]+:\s*\$\{\{[^\n]*\}\}\s*$/gm, '');
    expect(/\$\{\{\s*(?:steps|needs)\.\w+\.outputs\./.test(inline)).toBe(false);
  });
});

describe('release cache workflow guardrails', () => {
  const content = readFileSync(RELEASE_CACHE_WORKFLOW, 'utf8');
  const workflow = stripComments(content);
  const { header, jobs } = splitAtJobs(content);

  it('never triggers on tags or pull requests', () => {
    expect(/^on:/m.test(header)).toBe(true);
    expect(/\btags(-ignore)?:/.test(header), 'no tag trigger').toBe(false);
    expect(/\bpull_request/.test(header), 'no pull_request trigger').toBe(false);
    expect(/\bworkflow_run\b/.test(header), 'no workflow_run trigger').toBe(false);
    expect(/^ {2}push:\s*$/m.test(header)).toBe(true);
    expect(/^ {4}branches:\s*\[\s*main\s*\]\s*$/m.test(header)).toBe(true);
  });

  it('uses no secrets and no write scope', () => {
    expect(/\bsecrets\b/.test(workflow), 'release-cache must not reference secrets').toBe(false);
    expect(contentsPermission(header)).toBe('read');
    expect(/:\s*write/.test(workflow), 'release-cache must not request any write scope').toBe(
      false,
    );
    expect(/tauri-apps\/tauri-action/.test(jobs)).toBe(false);
    expect(/gh release/.test(jobs)).toBe(false);
  });
});
