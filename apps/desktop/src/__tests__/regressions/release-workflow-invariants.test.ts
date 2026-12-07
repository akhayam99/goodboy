// @vitest-environment node
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const DESKTOP_SRC = join(__dirname, '..', '..');
const REPO_ROOT = join(DESKTOP_SRC, '..', '..', '..');
const RELEASE_WORKFLOW = join(REPO_ROOT, '.github', 'workflows', 'release.yml');
const HOMEBREW_WORKFLOW = join(REPO_ROOT, '.github', 'workflows', 'homebrew.yml');
const RELEASE_CACHE_WORKFLOW = join(REPO_ROOT, '.github', 'workflows', 'release-cache.yml');

const TAURI_ACTION_SHA = '1deb371b0cd8bd54025b384f1cd735e725c4060f';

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
  const macos = jobBlock(blocks, 'macos');
  const linux = jobBlock(blocks, 'linux');
  const attach = jobBlock(blocks, 'attach');
  const windows = jobBlock(blocks, 'windows');
  const attachWindows = jobBlock(blocks, 'attach-windows');
  const windowsDryRun = jobBlock(blocks, 'windows-dry-run');
  const workflow = stripComments(content);

  const effectiveContents = (block: string): string =>
    contentsPermission(block) ?? contentsPermission(header) ?? 'write';

  it('has exactly the macos, linux, attach and windows jobs', () => {
    expect([...blocks.keys()].sort()).toEqual([
      'attach',
      'attach-windows',
      'linux',
      'macos',
      'windows',
      'windows-dry-run',
    ]);
  });

  it('restores the keychain search list on exit with every path kept whole', () => {
    const trapAt = macos.indexOf('trap restore_keychains EXIT');
    const createAt = macos.indexOf('security create-keychain');
    expect(trapAt, 'the signing step sets an EXIT trap').toBeGreaterThan(-1);
    expect(trapAt, 'the trap is set before the keychain exists').toBeLessThan(createAt);
    expect(/\$previous_keychains\b/.test(macos), 'the list expands only as a quoted array').toBe(
      false,
    );
    expect(/list-keychains[^\n]*-s \$/.test(macos), 'no unquoted search list').toBe(false);
  });

  it('never publishes a release, only drafts', () => {
    const drafts = [...workflow.matchAll(/releaseDraft:\s*(\S+)/g)].map((match) => match[1]);
    expect(drafts.length, 'the tauri-action step must set releaseDraft').toBeGreaterThan(0);
    expect(
      drafts.every((value) => value === 'true'),
      'every releaseDraft must be true',
    ).toBe(true);
    expect(/releaseDraft:\s*true/.test(macos), 'macos job must set releaseDraft: true').toBe(true);
    expect(/--draft(=|\s+)false/.test(workflow), 'no gh call may un-draft a release').toBe(false);
    expect(/gh release (edit|create|delete)/.test(workflow), 'no gh call may publish').toBe(false);
    expect(/--latest/.test(workflow), 'no gh call may mark a release latest').toBe(false);
  });

  it('lets only the macos job create the release and write latest.json and signatures', () => {
    expect(countMatches(workflow, /uses:\s*tauri-apps\/tauri-action@/)).toBe(1);
    expect(/uses:\s*tauri-apps\/tauri-action@/.test(macos)).toBe(true);
    expect(/uploadUpdaterJson:\s*false/.test(macos), 'macos must keep latest.json on').toBe(false);
    expect(/uploadUpdaterSignatures:\s*false/.test(macos), 'macos must keep signatures on').toBe(
      false,
    );
    expect(
      /TAURI_SIGNING_PRIVATE_KEY:\s*\$\{\{\s*secrets\.TAURI_SIGNING_PRIVATE_KEY\s*\}\}/.test(macos),
    ).toBe(true);
    for (const [name, block] of [
      ['linux', linux],
      ['attach', attach],
    ] as const) {
      expect(/TAURI_SIGNING/.test(block), `${name} must not hold updater signing keys`).toBe(false);
      expect(/APPLE_/.test(block), `${name} must not hold apple signing secrets`).toBe(false);
    }
    expect(/latest\.json/.test(linux), 'linux must not touch latest.json').toBe(false);
  });

  it('lets attach upload only the three linux bundles and nothing else', () => {
    const upload = stepBlock({ block: attach, name: 'attach linux bundles' });
    expect(/gh release upload/.test(workflow), 'no upload through the tag lookup').toBe(false);
    expect(countMatches(attach, /--method POST/), 'exactly one upload call').toBe(1);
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

  it('never signs linux bundles and never runs tauri-action in linux', () => {
    expect(/tauri-apps\/tauri-action/.test(linux)).toBe(false);
    expect(
      /tauri build --bundles appimage,deb,rpm --no-sign\s*$/m.test(linux),
      'linux job must build appimage,deb,rpm with --no-sign',
    ).toBe(true);
    expect(/secrets\./.test(linux), 'linux job must not read any secret').toBe(false);
  });

  it('builds linux in parallel with macos and hands its bundles to attach by artifact', () => {
    expect(parseNeeds(macos)).toEqual([]);
    expect(parseNeeds(linux)).toEqual([]);
    expect(/^\s*name:\s*goodboy-linux-bundles\s*$/m.test(linux)).toBe(true);
    expect(/if-no-files-found:\s*error/.test(linux)).toBe(true);
    expect(/^\s*name:\s*goodboy-linux-bundles\s*$/m.test(attach)).toBe(true);
  });

  it('makes attach wait for both platform jobs', () => {
    expect(parseNeeds(attach)).toEqual(['linux', 'macos']);
  });

  it('gives contents: write only to macos, attach and attach-windows, and keeps linux read-only', () => {
    const writers = [...blocks.entries()]
      .filter(([, block]) => canWrite(effectiveContents(block)))
      .map(([name]) => name)
      .sort();
    expect(writers).toEqual(['attach', 'attach-windows', 'macos']);
    expect(contentsPermission(attach)).toBe('write');
    expect(contentsPermission(linux)).toBe('read');
    expect(/:\s*write/.test(linux), 'linux must not request any write scope').toBe(false);
  });

  it('keeps the windows build and the dry run read-only', () => {
    expect(contentsPermission(windows)).toBe('read');
    expect(contentsPermission(windowsDryRun)).toBe('read');
    expect(contentsPermission(attachWindows)).toBe('write');
    for (const [name, block] of [
      ['windows', windows],
      ['windows-dry-run', windowsDryRun],
    ] as const) {
      expect(/:\s*write/.test(block), `${name} must not request any write scope`).toBe(false);
    }
  });

  it('never lets a windows failure hold the macos release', () => {
    expect(/^\s*continue-on-error:\s*true\s*$/m.test(windows)).toBe(true);
    expect(/^\s*continue-on-error:\s*true\s*$/m.test(attachWindows)).toBe(true);
    for (const [name, block] of [
      ['macos', macos],
      ['linux', linux],
      ['attach', attach],
    ] as const) {
      expect(/continue-on-error/.test(block), `${name} must stay required`).toBe(false);
    }
    expect(parseNeeds(attachWindows)).toEqual(['macos', 'windows']);
    expect(parseNeeds(windows)).toEqual([]);
    expect(
      [macos, linux, attach].some((block) => /needs:[^\n]*windows/.test(block)),
      'no macos or linux job waits for windows',
    ).toBe(false);
  });

  it('lets attach-windows run on a tag push only and upload only the windows assets', () => {
    expect(/^\s*if:\s*github\.event_name == 'push'\s*$/m.test(attachWindows)).toBe(true);
    expect(/workflow_dispatch/.test(attachWindows)).toBe(false);
    expect(/gh release upload/.test(attachWindows)).toBe(false);
    expect(countMatches(attachWindows, /--method POST/), 'one upload helper').toBe(1);
    expect(/TAURI_SIGNING|APPLE_/.test(attachWindows), 'no signing secrets').toBe(false);
    const upload = stepBlock({
      block: attachWindows,
      name: 'attach installer and merge latest.json',
    });
    const calls = [...upload.matchAll(/^\s*(?:\w+=\$\()?replace (\S+) /gm)].map(
      (match) => match[1],
    );
    expect(calls).toEqual(['"$installer"', '"$signature"', 'latest.json']);
    expect(/find windows-installer -type f -name '\*-setup\.exe'/.test(upload)).toBe(true);
    expect(/signature="\$installer\.sig"/.test(upload)).toBe(true);
    const secrets = [...attachWindows.matchAll(/secrets\.([A-Z0-9_]+)/g)].map((match) => match[1]);
    expect(secrets.length).toBeGreaterThan(0);
    expect(secrets.every((secret) => secret === 'GITHUB_TOKEN')).toBe(true);
  });

  it('keeps the windows dry run to manual runs and away from every release write', () => {
    expect(/^\s*if:\s*github\.event_name == 'workflow_dispatch'\s*$/m.test(windowsDryRun)).toBe(
      true,
    );
    expect(/gh release (upload|edit|create|delete)/.test(windowsDryRun)).toBe(false);
    expect(/gh release/.test(windowsDryRun.replace(/gh release download/g, ''))).toBe(false);
    expect(/--method\s+(POST|PUT|PATCH|DELETE)/.test(windowsDryRun)).toBe(false);
    expect(/uploads\.github\.com/.test(windowsDryRun)).toBe(false);
    expect(/releases\/assets/.test(windowsDryRun)).toBe(false);
    expect(/tauri-apps\/tauri-action/.test(windowsDryRun)).toBe(false);
  });

  it('builds the windows installer without tauri-action and without apple or release writes', () => {
    expect(/tauri-apps\/tauri-action/.test(windows)).toBe(false);
    expect(/APPLE_/.test(windows)).toBe(false);
    expect(/gh release/.test(windows)).toBe(false);
    expect(/--method\s+(POST|PUT|PATCH|DELETE)/.test(windows)).toBe(false);
    expect(/^\s*name:\s*goodboy-windows-installer\s*$/m.test(windows)).toBe(true);
    expect(/^\s*name:\s*goodboy-windows-installer\s*$/m.test(attachWindows)).toBe(true);
    expect(/^\s*name:\s*goodboy-windows-installer\s*$/m.test(windowsDryRun)).toBe(true);
  });

  it('exposes attach to the github token only', () => {
    const secrets = [...attach.matchAll(/secrets\.([A-Z0-9_]+)/g)].map((match) => match[1]);
    expect(secrets.length).toBeGreaterThan(0);
    expect(secrets.every((secret) => secret === 'GITHUB_TOKEN')).toBe(true);
  });

  it('pins tauri-action to the reviewed sha in the macos job', () => {
    const pin = new RegExp(`tauri-apps/tauri-action@${TAURI_ACTION_SHA}(\\s|$)`);
    expect(pin.test(macos), 'macos job must pin tauri-action to the reviewed sha').toBe(true);
    const uses = [...workflow.matchAll(/uses:\s*tauri-apps\/tauri-action@(\S+)/g)].map(
      (match) => match[1],
    );
    expect(uses).toEqual([TAURI_ACTION_SHA]);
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

  it('hands step outputs to later steps through env, never inline in a run block', () => {
    const inline = jobs.replace(/^\s+[A-Z0-9_]+:\s*\$\{\{[^\n]*\}\}\s*$/gm, '');
    expect(/\$\{\{\s*steps\.meta\.outputs\./.test(inline)).toBe(false);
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
