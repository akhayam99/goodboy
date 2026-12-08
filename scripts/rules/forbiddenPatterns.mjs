import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { booleanNameLines } from './ast/booleanName.mjs';
import { BOOLEAN_PREFIXES } from './ast/booleanPrefixes.mjs';
import { ABSOLUTE_POPOVER_RULE } from './absolutePopover.mjs';
import { DIFF_FONT_SANS_RULE } from './diffFontSans.mjs';
import { HAND_WRITTEN_AGE_RULE } from './handWrittenAge.mjs';
import { paramShapeLines } from './ast/paramShape.mjs';
import { RAW_COLOR_RULE } from './rawColor.mjs';
import { unbracedIfLines } from './ast/unbracedIf.mjs';
import { unusedImportLines } from './ast/unusedImport.mjs';

export const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

export const BASELINE_FILES = {
  core: 'apps/desktop/src/__tests__/regressions/forbidden-patterns.baseline.json',
  guards: 'apps/desktop/src/__tests__/regressions/forbidden-patterns-guards.baseline.json',
};

const IGNORED_SEGMENTS = new Set(['node_modules', 'dist', 'target', 'gen']);
const TEST_SEGMENTS = new Set(['__tests__', 'testing']);
const TEST_NAME = /\.test\.(?:ts|tsx|mjs)$/;
const PACKAGE_SOURCE = /^packages[/]([^/]+)[/]src[/]/;
const CONFIG_EXTENSIONS = new Set(['.yml', '.yaml', '.toml']);

const extensionOf = ({ name }) => (name.includes('.') ? name.slice(name.lastIndexOf('.')) : '');

const areaOf = ({ path }) => {
  if (
    path.startsWith('apps/desktop/src-tauri/src/') ||
    path.startsWith('apps/desktop/src-tauri/examples/')
  ) {
    return 'tauri';
  }
  if (path.startsWith('apps/desktop/src/')) {
    return 'desktop';
  }
  if (path.startsWith('website/src/')) {
    return 'website';
  }
  if (path.startsWith('scripts/')) {
    return 'scripts';
  }
  return PACKAGE_SOURCE.exec(path)?.[1] ?? null;
};

const isConfigPath = ({ path, name }) => {
  if (!CONFIG_EXTENSIONS.has(extensionOf({ name })) || name === 'pnpm-lock.yaml') {
    return false;
  }
  const depth = path.split('/').length;
  return (
    depth === 1 ||
    path.startsWith('.github/') ||
    (path.startsWith('apps/desktop/src-tauri/') && depth === 4)
  );
};

const kindOf = ({ path, name, area }) => {
  const extension = extensionOf({ name });
  if (extension === '.md') {
    return 'doc';
  }
  if (extension === '.json') {
    return 'data';
  }
  if (area === 'scripts') {
    return extension === '.mjs' ? 'script' : null;
  }
  if (area !== null && (extension === '.ts' || extension === '.tsx') && area !== 'tauri') {
    return 'ts';
  }
  if (area !== null && extension === '.css') {
    return 'css';
  }
  if (area === 'tauri' && extension === '.rs') {
    return 'rust';
  }
  return isConfigPath({ path, name }) ? 'config' : null;
};

export const classifyPath = ({ path }) => {
  const segments = path.split('/');
  const name = segments[segments.length - 1] ?? '';
  if (segments.some((segment) => IGNORED_SEGMENTS.has(segment)) || name.endsWith('.d.ts')) {
    return null;
  }
  const area = areaOf({ path });
  const kind = kindOf({ path, name, area });
  if (kind === null) {
    return null;
  }
  const isTest =
    TEST_NAME.test(name) || segments.slice(0, -1).some((segment) => TEST_SEGMENTS.has(segment));
  const isCore =
    !isTest && (kind === 'rust' || kind === 'config' || (kind === 'ts' && area !== 'website'));
  return { path, kind, area, isTest, scope: isCore ? 'core' : 'extended' };
};

export const readSource = ({ path, text }) => {
  const classified = classifyPath({ path });
  return classified === null ? null : { ...classified, lines: text.split('\n') };
};

const walk = ({ directory }) => {
  if (!existsSync(directory)) {
    return [];
  }
  return readdirSync(directory).flatMap((entry) => {
    if (IGNORED_SEGMENTS.has(entry)) {
      return [];
    }
    const full = join(directory, entry);
    return statSync(full).isDirectory() ? walk({ directory: full }) : [full];
  });
};

const directChildren = ({ directory }) =>
  existsSync(directory) ? readdirSync(directory).map((entry) => join(directory, entry)) : [];

const toRepoPath = ({ full }) => relative(REPO_ROOT, full).split(sep).join('/');

export const collectSources = () => {
  const packageSources = readdirSync(join(REPO_ROOT, 'packages')).map((name) =>
    join(REPO_ROOT, 'packages', name, 'src'),
  );
  const directories = [
    join(REPO_ROOT, 'apps', 'desktop', 'src'),
    join(REPO_ROOT, 'apps', 'desktop', 'src-tauri', 'src'),
    join(REPO_ROOT, 'apps', 'desktop', 'src-tauri', 'examples'),
    join(REPO_ROOT, 'website', 'src'),
    join(REPO_ROOT, 'scripts'),
    join(REPO_ROOT, 'docs'),
    join(REPO_ROOT, '.github'),
    ...packageSources,
  ];
  const fullPaths = [
    ...directChildren({ directory: REPO_ROOT }),
    ...directChildren({ directory: join(REPO_ROOT, 'apps', 'desktop', 'src-tauri') }),
    ...directories.flatMap((directory) => walk({ directory })),
  ].filter((full) => statSync(full).isFile());
  return fullPaths.flatMap((full) => {
    const path = toRepoPath({ full });
    return classifyPath({ path }) === null
      ? []
      : [readSource({ path, text: readFileSync(full, 'utf8') })];
  });
};

const STRING_LITERAL = /'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`/g;
const TOOLING_DIRECTIVE =
  /[/][/]\s*@(?:vitest-environment|ts-expect-error|ts-ignore)|[/][/][/]\s*<reference|[/]\*\s*@vite-ignore\s*\*[/]/;

const DASHES = [String.fromCharCode(0x2013), String.fromCharCode(0x2014)];

export const withoutStrings = (line) => line.replace(STRING_LITERAL, '""');

const countLines = ({ file, matches }) => file.lines.filter(matches).length;

const hasCodeComment = (line) => {
  if (TOOLING_DIRECTIVE.test(line)) {
    return false;
  }
  const code = withoutStrings(line);
  return /(^|[^:])\/\/|\/\*/.test(code);
};

const hasCssComment = (line) => line.includes('/*');

const ENTITY_KEYED_SETTING =
  /`[a-z][A-Za-z0-9_]*(?:[.][A-Za-z0-9_]+)+[.]\$\{(?:[A-Za-z]+[.])?(?:workspaceId|projectId|sessionId)\}/;
const RAW_FONT_WEIGHT = /(?<![\w-])(?:[\w-]+:)*font-(?:medium|semibold)(?![\w-])/;
const RAW_LEADING = /(?<![\w-])(?:[\w-]+:)*leading-(?:\d|\[|[a-z])/;
const RAW_TRACKING = /(?<![\w-])(?:[\w-]+:)*tracking-(?:\[|[a-z])/;
const RAW_SCROLLER = /(?<![\w-])(?:[\w-]+:)*overflow-(?:x-|y-)?(?:auto|scroll)(?![\w-])/;
const TONE_BORDER_RAIL = /(?<![\w-])(?:[\w-]+:)*border-l-(?:2|4)(?![\w-])/;
const ROUNDED = /(?<![\w-])(?:[\w-]+:)*rounded(?:-|\b)/;
const HALF_STEP_SPACING =
  /(?<![\w-])(?:[\w-]+:)*-?(?:p|px|py|pt|pb|pl|pr|ps|pe|gap|gap-x|gap-y|m|mx|my|mt|mb|ml|mr|space-x|space-y)-[1-5]\.5(?![\w-])/;
const SPACING_ROOTS = ['apps/desktop/src/', 'packages/ui/src/'];
const SPACING_EXEMPT = /^apps[/]desktop[/]src[/]app[/]components[/]MockScene[/]/;
const GAP_OFF_SCALE = /(?<![\w-])gap-(?:[xy]-)?(?:3|6)(?![\w.-])/g;
const PADDING_OFF_SCALE =
  /(?<![\w-])(?:(?:p|py|pt|pb)-3|(?:p|px|py|pt|pb|pl|pr|ps|pe)-(?:5|7|9|[1-9]\d))(?![\w.-])/g;
const RAW_LAYOUT_GAP = /(?<![\w-])gap-(?:[xy]-)?(?:2|4|8)(?![\w.-])/g;
const RAW_LAYOUT_PADDING = /(?<![\w-])(?:p|px|py|pt|pb)-(?:4|6|8)(?![\w.-])/g;
const NAME_AS_MEASURE =
  /(?<![\w-])(?:size|w|h|min-w|min-h|max-w|max-h)-(?:tight|default|section|inset)(?![\w.-])/g;
const RETIRED_TYPE_ROLE =
  /(?<![\w-])(?:[\w-]+:)*text-(?:row-strong|row|lead|comment|control|eyebrow|rail|code-row)(?![\w-])/;
const FORMAT_ERROR_OWNER = 'packages/ui/src/formatError.ts';
const INVOKE_OWNER = 'apps/desktop/src/shared/lib/invokeCommand.ts';
const CAUGHT_SOURCE = /^(?:apps[/]desktop[/]src|packages[/]ui[/]src|packages[/]core[/]src)[/]/;
export const TAURI_CORE_IMPORT =
  /import\s+\{[^}]*\binvoke\b[^}]*\}\s*from\s*['"]@tauri-apps\/api\/core['"]|import\s+\*\s+as\s+\w+\s+from\s*['"]@tauri-apps\/api\/core['"]|import\(\s*['"]@tauri-apps\/api\/core['"]\s*\)|require\(\s*['"]@tauri-apps\/api\/core['"]\s*\)/g;
const OPEN_OWNER = 'apps/desktop/src/features/open/';
const RAW_OPEN_IMPORT =
  /import\s+\{[^}]*\b(?:openUrl|openArtifactMirror|openInEditor)\b[^}]*\}\s*from\s*['"][^'"]+['"]/g;
const CATCH_BINDING = /\bcatch\s*\(\s*(\w+)|\.catch\(\s*\(?\s*(\w+)/;
const CATCH_CONTINUATION_BINDING = /^\s*\(?\s*(\w+)\s*(?::[^)=]*)?\)?\s*=>/;

const braceDelta = (text) => {
  const code = withoutStrings(text);
  return code.split('{').length - code.split('}').length;
};

const stringifies = ({ line, name }) =>
  new RegExp(
    `\\bString\\(\\s*${name}\\s*\\)|\\$\\{\\s*${name}\\s*\\}|\\b${name}\\s*\\+\\s*(?:''|"")|(?:''|"")\\s*\\+\\s*${name}\\b|\\b${name}\\.toString\\(\\)|new Error\\(\\s*${name}\\s*\\)`,
  ).test(line);

export const countStringifiedCaughtErrors = (file) => {
  let depth = 0;
  let scopes = [];
  let previous = '';
  let count = 0;
  for (const line of file.lines) {
    const binding = CATCH_BINDING.exec(line);
    const continuation = /\.catch\(\s*$/.test(previous)
      ? CATCH_CONTINUATION_BINDING.exec(line)
      : null;
    const name = binding?.[1] ?? binding?.[2] ?? continuation?.[1];
    if (name !== undefined) {
      const at = binding?.index ?? 0;
      scopes = [...scopes, { name, depth: depth + braceDelta(line.slice(0, at)) }];
    }
    if (scopes.some((scope) => stringifies({ line, name: scope.name }))) {
      count += 1;
    }
    depth += braceDelta(line);
    scopes = scopes.filter((scope) => depth > scope.depth);
    previous = line;
  }
  return count;
};

const SCROLL_OWNER = 'packages/ui/src/components/ScrollFade/index.tsx';
export const FOOTER_CTA_BAR =
  /<footer\b|\bPopoverFooter\b|\bPANE_RHYTHM\.dock\b|\bdock=\{(?![^}]*\bcomposer\b)/;

const TITLE_ROW_OWNER = 'packages/ui/src/components/PaneShell/PaneTitleRow.tsx';
const PAGE_TITLE_EXEMPT = /^apps\/desktop\/src\/app\/components\/MockScene\/|\/ErrorBoundary\.tsx$/;
const PAGE_TITLE_TAG = /<h1\b|\bas="h1"/;
const PAGE_TITLE_WINDOW = 5;

const isPageTitleAt = ({ lines, index }) =>
  PAGE_TITLE_TAG.test(lines[index] ?? '') &&
  lines.slice(index, index + PAGE_TITLE_WINDOW).some((near) => near.includes('text-title'));

const countPageTitleRows = (file) =>
  file.path === TITLE_ROW_OWNER || PAGE_TITLE_EXEMPT.test(file.path)
    ? 0
    : file.lines.filter((_line, index) => isPageTitleAt({ lines: file.lines, index })).length;

const countClassLines = ({ file, pattern }) =>
  countLines({ file, matches: (line) => pattern.test(line) });

const TOP_LEVEL_COMPONENT =
  /^(?:export )?(?:const [A-Z][a-z][A-Za-z0-9]* = (?:memo\()?\(|function [A-Z])/;

const RUST_ELSE = /\}\s*else\b/;
const SIBLING_MARGIN =
  /(?<![\w-])(?:[\w-]+:)*-?m(?:[trbl]|[xy](?!-auto\b))?-(?:\d|\[|px\b|auto\b|\()/;
const OPTICAL_NUDGE = /(?<![\w-])(?:[\w-]+:)*-?m[trbl]-(?:0\.5|px)(?![\w.-])/g;

const withoutNudges = (line) => line.replace(OPTICAL_NUDGE, ' ');
const HOOK_FILE = /^(use[A-Z][A-Za-z0-9]*)\.tsx?$/;

export const componentNameOf = ({ path }) => {
  const segments = path.split('/');
  const name = segments[segments.length - 1] ?? '';
  if (!name.endsWith('.tsx') || name.endsWith('.test.tsx')) {
    return null;
  }
  const base = name === 'index.tsx' ? (segments[segments.length - 2] ?? '') : name.slice(0, -4);
  return /^[A-Z][A-Za-z0-9]*$/.test(base) ? base : null;
};

const countPropsNamedProps = (file) => {
  const component = componentNameOf({ path: file.path });
  if (component === null) {
    return 0;
  }
  const pattern = new RegExp(`^type ${component}Props\\b`);
  return countLines({ file, matches: (line) => pattern.test(line) });
};

export const isFlatHook = ({ path }) => {
  const segments = path.split('/');
  const name = segments[segments.length - 1] ?? '';
  const hook = HOOK_FILE.exec(name)?.[1];
  if (hook === undefined) {
    return false;
  }
  return segments[segments.length - 2] !== hook.slice(3);
};

const astRule = ({ id, lines, hint }) => ({
  id,
  kinds: ['ts'],
  ledger: 'own',
  lines,
  count: (file) => lines({ file }).length,
  hint,
});

const lineRule = ({ id, matches, hint, kinds = ['ts'], ...rest }) => ({
  id,
  kinds,
  matches,
  count: (file) => countLines({ file, matches }),
  hint,
  ...rest,
});

const countOccurrences = ({ file, patterns }) =>
  file.lines.reduce(
    (total, line) =>
      total + patterns.reduce((sum, pattern) => sum + (line.match(pattern)?.length ?? 0), 0),
    0,
  );

const spacingRule = ({ id, patterns, hint }) => {
  const singles = patterns.map((pattern) => new RegExp(pattern.source));
  return {
    id,
    kinds: ['ts'],
    roots: SPACING_ROOTS,
    matches: (line) => singles.some((single) => single.test(line)),
    count: (file) => (SPACING_EXEMPT.test(file.path) ? 0 : countOccurrences({ file, patterns })),
    hint,
  };
};

export const RULES = [
  lineRule({ id: 'else-branch', matches: (line) => /\}\s*else\b/.test(line) }),
  astRule({
    id: 'if-without-braces',
    lines: unbracedIfLines,
    hint: 'put the body of every if in braces, whatever the statement (AGENTS.md rule 6)',
  }),
  astRule({
    id: 'unused-import',
    lines: unusedImportLines,
    hint: 'delete the import: nothing in the file reads it (AGENTS.md rule 8)',
  }),
  {
    id: 'extra-component-per-file',
    kinds: ['ts'],
    count: (file) =>
      file.path.endsWith('.tsx')
        ? Math.max(0, countLines({ file, matches: (line) => TOP_LEVEL_COMPONENT.test(line) }) - 1)
        : 0,
  },
  lineRule({
    id: 'function-component',
    matches: (line) => /^(?:export )?function [A-Z]/.test(line),
  }),
  {
    id: 'comment',
    kinds: ['ts', 'rust', 'css', 'script'],
    includeTests: true,
    count: (file) =>
      countLines({ file, matches: file.kind === 'css' ? hasCssComment : hasCodeComment }),
  },
  lineRule({ id: 'config-comment', kinds: ['config'], matches: (line) => /^\s*#/.test(line) }),
  lineRule({
    id: 'em-dash',
    kinds: ['ts', 'rust', 'config', 'css', 'script', 'doc', 'data'],
    includeTests: true,
    matches: (line) => DASHES.some((dash) => line.includes(dash)),
  }),
  lineRule({
    id: 'interface',
    matches: (line) => /^\s*(?:export )?interface \w/.test(line),
  }),
  lineRule({
    id: 'export-function',
    matches: (line) => /^export (?:async )?function\b/.test(line),
  }),
  lineRule({ id: 'export-default', matches: (line) => /^export default\b/.test(line) }),
  lineRule({
    id: 'any',
    matches: (line) => /(?::\s*any\b|\bas any\b|<any>)/.test(withoutStrings(line)),
  }),
  {
    id: 'invoke-in-component-or-hook',
    kinds: ['ts'],
    count: (file) =>
      /\/(?:components|hooks)\/|\/use[A-Z][A-Za-z]*(?:\/|\.ts)/.test(file.path)
        ? countLines({
            file,
            matches: (line) =>
              /^import \{[^}]*\binvoke\b[^}]*\} from '@tauri-apps\/api\/core'/.test(line),
          })
        : 0,
  },
  {
    id: 'raw-tauri-invoke',
    kinds: ['ts'],
    count: (file) =>
      file.path === INVOKE_OWNER
        ? 0
        : (file.lines.join('\n').match(TAURI_CORE_IMPORT) ?? []).length,
    hint: 'call invokeCommand from shared/lib/invokeCommand.ts, never invoke: it gives every rejection a kind and a message',
  },
  {
    id: 'raw-open',
    kinds: ['ts'],
    count: (file) =>
      file.path.startsWith(OPEN_OWNER)
        ? 0
        : (file.lines.join('\n').match(RAW_OPEN_IMPORT) ?? []).length,
    hint: "open a target with openTarget from features/open, and say place: outside for a page that must leave the app; never import openUrl, openArtifactMirror or openInEditor; a folder is { kind: 'folder' } and a file is { kind: 'file' }",
  },
  {
    id: 'stringified-error',
    kinds: ['ts'],
    count: (file) =>
      CAUGHT_SOURCE.test(file.path) && file.path !== FORMAT_ERROR_OWNER
        ? countStringifiedCaughtErrors(file)
        : 0,
    hint: 'show a caught error with formatError from @goodboy/ui: String(error) prints [object Object] on a {kind, message} rejection',
  },
  {
    id: 'raw-font-weight',
    kinds: ['ts'],
    count: (file) => countClassLines({ file, pattern: RAW_FONT_WEIGHT }),
    hint: 'the weight comes with the role: text-heading, text-title, text-chip',
  },
  {
    id: 'raw-leading',
    kinds: ['ts'],
    count: (file) => countClassLines({ file, pattern: RAW_LEADING }),
    hint: 'the line box comes with the role: text-prose, not text-sm leading-relaxed',
  },
  {
    id: 'raw-tracking',
    kinds: ['ts'],
    count: (file) => countClassLines({ file, pattern: RAW_TRACKING }),
    hint: 'tracking lives inside the roles: text-display, text-title',
  },
  {
    id: 'raw-scroller',
    kinds: ['ts'],
    count: (file) =>
      file.path === SCROLL_OWNER ? 0 : countClassLines({ file, pattern: RAW_SCROLLER }),
    hint: 'a region that scrolls is a ScrollFade',
  },
  lineRule({
    id: 'tone-border-rail',
    matches: (line) => TONE_BORDER_RAIL.test(line) && ROUNDED.test(line),
    hint: 'a tone on a rounded box is a bar inside it, not a side border',
  }),
  ABSOLUTE_POPOVER_RULE,
  lineRule({
    id: 'footer-cta-bar',
    matches: (line) => FOOTER_CTA_BAR.test(line),
    hint: 'a form or creation ends with FormActions inline after its content, never a footer bar with a divider (packages/ui/design/layout.md, Form actions)',
  }),
  DIFF_FONT_SANS_RULE,
  {
    id: 'page-title-row',
    kinds: ['ts'],
    count: countPageTitleRows,
    hint: 'a page title is PaneTitleRow, the only h1 at text-title; a document own heading is content (packages/ui/design/layout.md, The page header)',
  },
  {
    id: 'half-step-spacing',
    kinds: ['ts'],
    count: (file) => countClassLines({ file, pattern: HALF_STEP_SPACING }),
    hint: 'spacing sits on the 4px grid: use 1, 2 or 3 (4, 8, 12px), never 1.5, 2.5 or 3.5',
  },
  spacingRule({
    id: 'gap-off-scale',
    patterns: [GAP_OFF_SCALE],
    hint: 'a gap between blocks is gap-tight (8), gap-default (16) or gap-section (32), never gap-3 (12) or gap-6 (24): a list or a label and its field is tight, fields and cards in a grid are default, sections are section (packages/ui/DESIGN-SYSTEM.md, Gap scale)',
  }),
  spacingRule({
    id: 'padding-off-scale',
    patterns: [PADDING_OFF_SCALE],
    hint: 'padding is p-default (16) on a card or drawer, px-inset and pb-inset (24) on a page, pb-section (32) under a reading head; 12 stays only as px-3, pl-3 or pr-3 inside a control, and 20, 28, 40, 48 are gone (packages/ui/DESIGN-SYSTEM.md, Spacing scale)',
  }),
  spacingRule({
    id: 'raw-layout-spacing',
    patterns: [RAW_LAYOUT_GAP, RAW_LAYOUT_PADDING, NAME_AS_MEASURE],
    hint: 'write a layout gap or a padding of 16 and up with its name: gap-tight, gap-default, gap-section, p-default, px-inset, pb-inset, pb-section; gap-0.5, gap-1 and padding up to p-2 stay raw inside one control, and a spacing name is never a size (size-tight, w-section)',
  }),
  HAND_WRITTEN_AGE_RULE,
  lineRule({
    id: 'retired-type-role',
    matches: (line) => RETIRED_TYPE_ROLE.test(line),
    hint: 'the nine roles are display, title, heading, prose, body, ui, meta, chip and code: text-lead is text-heading, text-comment is text-prose, text-row and text-row-strong are text-ui, text-control and text-eyebrow are text-meta, text-rail is text-chip, text-code-row is text-code',
  }),
  astRule({
    id: 'param-shape',
    lines: paramShapeLines,
    hint: 'take one destructured object with a named Params or Props type: no positional parameter, no bare name, no inline object type in the signature (AGENTS.md rule 1)',
  }),
  astRule({
    id: 'boolean-name',
    lines: booleanNameLines,
    hint: `name a boolean ${BOOLEAN_PREFIXES.join(', ')} plus a capital, optional and nullable ones included, for a prop, a field and useState (AGENTS.md rule 2)`,
  }),
  lineRule({
    id: 'entity-keyed-setting',
    ledger: 'own',
    matches: (line) => ENTITY_KEYED_SETTING.test(line),
    hint: 'a value that belongs to one workspace, project or session goes in workspace_values or project_values (or a column), never in a settings key built with its id (docs/file-system.md, Where a preference lives)',
  }),
  RAW_COLOR_RULE,
  lineRule({
    id: 'rust-else',
    kinds: ['rust'],
    ledger: 'guards',
    matches: (line) => RUST_ELSE.test(withoutStrings(line)) && !/^\s*[/][/]/.test(line),
    hint: 'return early with a guard clause or let ... else; no } else chain (AGENTS.md rule 6)',
  }),
  lineRule({
    id: 'sibling-margin',
    kinds: ['ts', 'css'],
    ledger: 'guards',
    matches: (line) => SIBLING_MARGIN.test(withoutNudges(line)),
    hint: 'the parent gap spaces siblings: drop the margin and set gap on the parent (AGENTS.md rule 3)',
  }),
  lineRule({
    id: 'optical-nudge',
    kinds: ['ts', 'css'],
    ledger: 'guards',
    matches: (line) => withoutNudges(line) !== line,
    hint: 'a one or two pixel margin that aligns an icon with its text line: it only falls, so give the row an icon slot or align the items instead (AGENTS.md rule 3)',
  }),
  {
    id: 'hook-folder',
    kinds: ['ts'],
    ledger: 'guards',
    count: (file) => (isFlatHook({ path: file.path }) ? 1 : 0),
    hint: 'a hook is a folder useFoo/index.ts, even alone; only Name/useName.ts beside its component may stay flat (docs/file-system.md, Hooks)',
  },
  {
    id: 'props-named-props',
    kinds: ['ts'],
    ledger: 'guards',
    count: countPropsNamedProps,
    hint: 'a component names its local props type Props, never after the component (docs/typescript/components.md)',
  },
];

export const applies = ({ rule, file }) => {
  if (!rule.kinds.includes(file.kind) || (file.isTest && rule.includeTests !== true)) {
    return false;
  }
  return rule.roots === undefined || rule.roots.some((root) => file.path.startsWith(root));
};

const OWN_PREFIX = 'rule:';

export const ledgerOf = ({ rule, file }) => {
  if (rule.ledger === 'own') {
    return `${OWN_PREFIX}${rule.id}`;
  }
  return rule.ledger === 'guards' || file.scope === 'extended' ? 'guards' : 'core';
};

export const ledgerPath = ({ ledger }) =>
  ledger.startsWith(OWN_PREFIX)
    ? join(
        dirname(BASELINE_FILES.core),
        `forbidden-patterns.${ledger.slice(OWN_PREFIX.length)}.baseline.json`,
      )
    : BASELINE_FILES[ledger];

const ledgerNames = ({ rules }) => [
  ...Object.keys(BASELINE_FILES),
  ...rules.filter((rule) => rule.ledger === 'own').map((rule) => `${OWN_PREFIX}${rule.id}`),
];

export const countFor = ({ rule, file }) => (applies({ rule, file }) ? rule.count(file) : 0);

export const matchedLineNumbers = ({ rule, file }) => {
  if (rule.lines !== undefined) {
    return [...new Set(rule.lines({ file }))];
  }
  return rule.matches === undefined
    ? []
    : file.lines.flatMap((line, index) => (rule.matches(line) ? [index + 1] : []));
};

const sortedEntries = ({ entries }) => entries.sort(([left], [right]) => left.localeCompare(right));

export const measure = ({ sources, rules = RULES }) => {
  const ledgers = Object.fromEntries(ledgerNames({ rules }).map((ledger) => [ledger, {}]));
  for (const rule of rules) {
    const perLedger = Object.fromEntries(Object.keys(ledgers).map((ledger) => [ledger, []]));
    for (const file of sources) {
      const count = countFor({ rule, file });
      if (count > 0) {
        perLedger[ledgerOf({ rule, file })].push([file.path, count]);
      }
    }
    const ledgerKey = ledgerOf({ rule, file: { scope: 'core' } });
    const homes = rule.ledger === 'own' ? [ledgerKey] : ['core', 'guards'];
    for (const ledger of homes) {
      if (ledger === 'guards' || rule.ledger !== 'guards') {
        ledgers[ledger][rule.id] = Object.fromEntries(
          sortedEntries({ entries: perLedger[ledger] }),
        );
      }
    }
  }
  return ledgers;
};

export const serializeLedger = ({ counts }) => `${JSON.stringify(counts, null, 2)}\n`;

const isCounts = (value) =>
  typeof value === 'object' &&
  value !== null &&
  Object.values(value).every(
    (files) =>
      typeof files === 'object' &&
      files !== null &&
      Object.values(files).every((count) => typeof count === 'number'),
  );

export const readBaselines = ({ root = REPO_ROOT, rules = RULES } = {}) =>
  Object.fromEntries(
    ledgerNames({ rules }).map((ledger) => {
      const full = join(root, ledgerPath({ ledger }));
      if (!existsSync(full)) {
        return [ledger, {}];
      }
      const parsed = JSON.parse(readFileSync(full, 'utf8'));
      return [ledger, isCounts(parsed) ? parsed : {}];
    }),
  );

export const hintOf = ({ ruleId }) => RULES.find((rule) => rule.id === ruleId)?.hint;

export const grownOffenses = ({ counts, baselines }) =>
  Object.keys(counts).flatMap((ledger) =>
    Object.entries(counts[ledger]).flatMap(([ruleId, files]) =>
      Object.entries(files).flatMap(([path, count]) => {
        const allowed = baselines[ledger]?.[ruleId]?.[path] ?? 0;
        return count > allowed ? [{ ruleId, path, count, allowed, hint: hintOf({ ruleId }) }] : [];
      }),
    ),
  );

export const shrunkOffenses = ({ counts, baselines }) =>
  Object.entries(baselines).flatMap(([ledger, rules]) =>
    Object.entries(rules).flatMap(([ruleId, files]) =>
      Object.entries(files).flatMap(([path, allowed]) => {
        const count = counts[ledger]?.[ruleId]?.[path] ?? 0;
        return count < allowed ? [{ ruleId, path, count, allowed }] : [];
      }),
    ),
  );

export const describeSlack = ({ offense }) =>
  `  - ${offense.ruleId} ${offense.path}: now ${offense.count}, baseline ${offense.allowed}`;

export const offensesFor = ({ sources, baselines }) =>
  sources.flatMap((file) =>
    RULES.flatMap((rule) => {
      const count = countFor({ rule, file });
      if (count === 0) {
        return [];
      }
      const allowed = baselines[ledgerOf({ rule, file })]?.[rule.id]?.[file.path] ?? 0;
      return count > allowed
        ? [
            {
              ruleId: rule.id,
              path: file.path,
              count,
              allowed,
              hint: rule.hint,
              lines: matchedLineNumbers({ rule, file }),
            },
          ]
        : [];
    }),
  );

export const describeOffense = ({ offense }) => {
  const hint = offense.hint === undefined ? '' : `, ${offense.hint}`;
  const lines =
    offense.lines === undefined || offense.lines.length === 0
      ? ''
      : ` at line ${offense.lines.slice(0, 5).join(', ')}`;
  return `  - ${offense.ruleId} ${offense.path}: ${offense.count} (baseline ${offense.allowed})${lines}${hint}`;
};
