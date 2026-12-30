// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'fs';
import { dirname, join, relative, resolve, sep } from 'path';
import { describe, expect, it } from 'vitest';

const DESKTOP_SRC = join(__dirname, '..', '..');
const TERMINAL_DIR = join(DESKTOP_SRC, 'shared', 'components', 'GenericTerminalPanel');
const TERMINAL_ENTRY = join(TERMINAL_DIR, 'index');
const HIGHLIGHT_DIR = join(DESKTOP_SRC, 'shared', 'lib', 'highlight');
const SKIP_SEGMENTS = new Set(['__tests__', 'node_modules', 'dist']);
const STATIC_IMPORT = /^(?:import|export)\s+(?!type\b)[^;]*?\sfrom\s+['"]([^'"]+)['"]/gm;
const PACKAGES_DIR = join(DESKTOP_SRC, '..', '..', '..', 'packages');
const TEST_FOLDERS = new Set(['test', 'testing']);
const RUNS_ON_IMPORT = /^(?:[\w.]+\(|import\s+['"]|(?:if|for|while|try|void|new|await)\b)/m;
const SIDE_EFFECT_IMPORT = /^import\s+['"]([^'"]+)['"]/gm;

type Edge = {
  readonly file: string;
  readonly target: string;
};

const listSources = (dir: string, acc: string[] = []): string[] => {
  for (const entry of readdirSync(dir)) {
    if (SKIP_SEGMENTS.has(entry)) {
      continue;
    }
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      listSources(full, acc);
      continue;
    }
    if (/\.tsx?$/.test(entry) && !/\.test\.tsx?$/.test(entry)) {
      acc.push(full);
    }
  }
  return acc;
};

const targetsOf = ({ source }: { readonly source: string }): ReadonlyArray<string> =>
  [...source.matchAll(STATIC_IMPORT), ...source.matchAll(SIDE_EFFECT_IMPORT)].map(
    (match) => match[1] ?? '',
  );

const staticEdges = (): ReadonlyArray<Edge> =>
  listSources(DESKTOP_SRC).flatMap((file) => {
    const source = readFileSync(file, 'utf8');
    return targetsOf({ source }).map((target) => ({ file, target }));
  });

const resolved = ({ file, target }: Edge): string =>
  target.startsWith('.') ? resolve(dirname(file), target) : target;

type SourceParams = {
  readonly source: string;
};

const withoutTemplates = ({ source }: SourceParams): string => source.replace(/`[^`]*`/g, '``');

type ModuleParams = {
  readonly path: string;
};

const moduleOf = ({ path }: ModuleParams): string =>
  path.replace(/\.tsx?$/, '').replace(/\/index$/, '');

const label = (edge: Edge) => `${relative(DESKTOP_SRC, edge.file)} -> ${edge.target}`;

describe('lazy boundaries', () => {
  const edges = staticEdges();

  it('reads a static import, a re-export and a side effect import, and skips a type or dynamic one', () => {
    expect(targetsOf({ source: "import { Terminal } from '@xterm/xterm';" })).toEqual([
      '@xterm/xterm',
    ]);
    expect(targetsOf({ source: "export * from './tokenize';" })).toEqual(['./tokenize']);
    expect(targetsOf({ source: "import './styles.css';" })).toEqual(['./styles.css']);
    expect(targetsOf({ source: "import type { Terminal } from '@xterm/xterm';" })).toEqual([]);
    expect(targetsOf({ source: "const mod = await import('./tokenize');" })).toEqual([]);
  });

  it('keeps xterm inside the terminal panel folder', () => {
    const offenders = edges
      .filter((edge) => edge.target.startsWith('@xterm/') && !edge.file.startsWith(TERMINAL_DIR))
      .map(label);
    expect(offenders).toEqual([]);
  });

  it('reaches the terminal panel only through its lazy wrapper', () => {
    const offenders = edges
      .filter((edge) => {
        if (edge.file.startsWith(TERMINAL_DIR + '/') && !edge.file.endsWith('index.tsx')) {
          return false;
        }
        const target = resolved(edge);
        return target === TERMINAL_ENTRY || target === TERMINAL_DIR;
      })
      .map(label);
    expect(offenders).toEqual([]);
  });

  it('keeps shiki inside the highlight folder and its tokenizer behind a dynamic import', () => {
    const shikiOutside = edges
      .filter((edge) => edge.target.startsWith('shiki') && !edge.file.startsWith(HIGHLIGHT_DIR))
      .map(label);
    const tokenizerStatic = edges
      .filter((edge) => resolved(edge) === join(HIGHLIGHT_DIR, 'tokenize'))
      .filter((edge) => !edge.file.endsWith(join('highlight', 'worker.ts')))
      .map(label);
    expect([...shikiOutside, ...tokenizerStatic]).toEqual([]);
  });

  it('loads the markdown preview of PromptField only through a dynamic import', () => {
    const preview = join(DESKTOP_SRC, 'shared', 'components', 'PromptField', 'PromptPreview');
    const promptField = readFileSync(
      join(DESKTOP_SRC, 'shared', 'components', 'PromptField', 'PromptFieldBody.tsx'),
      'utf8',
    );
    const offenders = edges.filter((edge) => resolved(edge) === preview).map(label);
    expect(offenders).toEqual([]);
    expect(promptField).toMatch(/lazy\(\(\) =>\s*import\('\.\/PromptPreview'\)/);
  });

  it('lets the build drop unused package modules and keeps the one that runs on import', () => {
    const declared = ['core', 'db', 'types', 'ui'].map((name) => {
      const root = join(PACKAGES_DIR, name);
      const manifest: unknown = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
      const running = listSources(join(root, 'src'))
        .filter((file) => !file.split(sep).some((part) => TEST_FOLDERS.has(part)))
        .filter((file) =>
          RUNS_ON_IMPORT.test(withoutTemplates({ source: readFileSync(file, 'utf8') })),
        )
        .map((file) => `./${relative(root, file)}`);
      return { name, manifest, running };
    });
    for (const { manifest, running } of declared) {
      expect(manifest).toHaveProperty('sideEffects', running.length === 0 ? false : running);
    }
    expect(declared.flatMap(({ running }) => running)).toEqual(['./src/useLastFocused/index.ts']);
  });

  it('starts the app without the board, the voice command map, the Fido pane or a store flow that waits for a press', () => {
    const targetsByFile = new Map<string, Array<string>>();
    for (const edge of edges) {
      const targets = targetsByFile.get(moduleOf({ path: edge.file })) ?? [];
      targets.push(moduleOf({ path: resolved(edge) }));
      targetsByFile.set(moduleOf({ path: edge.file }), targets);
    }
    const reached = new Set([join(DESKTOP_SRC, 'main')]);
    for (const path of reached) {
      for (const target of targetsByFile.get(path) ?? []) {
        reached.add(target);
      }
    }
    expect(reached.has(join(DESKTOP_SRC, 'store', 'store'))).toBe(true);
    const onDemand = [
      join(DESKTOP_SRC, 'features', 'workspace', 'components', 'StageBoard'),
      join(DESKTOP_SRC, 'features', 'workspace', 'components', 'StageBoard', 'WorkspaceBoard'),
      join(DESKTOP_SRC, 'features', 'commands', 'map', 'commandMap'),
      join(DESKTOP_SRC, 'features', 'voice', 'components', 'AssistantPane'),
      join(DESKTOP_SRC, 'features', 'connect', 'tools', 'GithubConnect'),
      join(DESKTOP_SRC, 'features', 'integrations', 'starred', 'refreshStarredIssues'),
      join(DESKTOP_SRC, 'features', 'mail', 'look', 'mailViewNowOf'),
      join(
        DESKTOP_SRC,
        ...'features/session/components/SessionOverviewPane/ProjectMountRows/detachPlan'.split('/'),
      ),
      join(DESKTOP_SRC, 'features', 'team', 'components', 'TeamPage'),
      join(DESKTOP_SRC, 'features', 'team', 'rows', 'teamRowsOf'),
      ...[
        'artifacts/artifactAgentActions',
        'ask/askActions',
        'ask/sendAskQuestion',
        'backup/backupActions',
        'backup/importActions',
        'cleanup/cleanupActions',
        'folder-writes/folderWriteActions',
        'github/openRequestActions',
        'github/createPrForSession',
        'history/historyActions',
        'history/applyHistoryDraft',
        'mail/loadMailLook',
        'mail/mailLookActions',
        'pr-series/mergeInOrder',
        'pr-series/prSeriesActions',
        'resolve/publication/publicationActions',
        'review-drafts/publishPrReview',
        'resolve/publication/publishConversations',
        'search-index/searchWork',
        'storage/storageActions',
        'task-finds/taskFindActions',
        'team/teamActions',
        'voice/runVoiceLoop',
        'voice/warm/sparePromptOf',
        'workflowStudio/workflowDraftActions',
        'workspaces/createWorkspaceWithFolders',
      ].map((path) => join(DESKTOP_SRC, 'store', 'slices', ...path.split('/'))),
    ];
    expect(onDemand.filter((path) => reached.has(path))).toEqual([]);
  });

  it('loads the mock scenes only through a dynamic import from main', () => {
    const offenders = edges
      .filter((edge) => edge.file === join(DESKTOP_SRC, 'main.tsx'))
      .filter((edge) => edge.target.includes('MockScene'))
      .map(label);
    expect(offenders).toEqual([]);
  });
});
