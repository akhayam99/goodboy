// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative, sep } from 'path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = join(__dirname, '..', '..', '..', '..', '..');
const SOURCE_ROOTS = [
  join(REPO_ROOT, 'apps', 'desktop', 'src'),
  join(REPO_ROOT, 'packages', 'ui', 'src'),
];
const SKIP_SEGMENTS = new Set(['__tests__', 'node_modules', 'dist']);

type Rule = {
  readonly pattern: RegExp;
  readonly hit: string;
  readonly allow: ReadonlyArray<string>;
  readonly why: string;
};

const NO_ALLOW: ReadonlyArray<string> = [];
const TONE_ALPHA_ALLOW = ['packages/ui/src/tint.ts', 'packages/ui/src/components/Button.tsx'];

const RULES = [
  {
    pattern: /placeholder:text-muted-foreground/,
    hit: 'className="placeholder:text-muted-foreground"',
    allow: NO_ALLOW,
    why: 'a placeholder is faint-foreground, so an empty field reads apart from a filled one',
  },
  {
    pattern: /(?:^|[^-\w])(?:hover:|focus-visible:)?text-provider-/,
    hit: 'className="text-provider-anthropic"',
    allow: NO_ALLOW,
    why: 'provider colors are logo colors for glyphs, never text: label text is foreground or muted-foreground',
  },
  {
    pattern: /(?:text|placeholder:text)-(?:muted-)?foreground\/\d+/,
    hit: 'className="text-muted-foreground/70"',
    allow: NO_ALLOW,
    why: 'text hierarchy uses foreground, muted, faint or disabled tokens without opacity',
  },
  {
    pattern:
      /focus-visible:ring-1(?!\d)|focus-visible:ring-\[|focus-(?:visible|within):ring-primary\/\d+/,
    hit: 'className="focus-visible:ring-1"',
    allow: NO_ALLOW,
    why: 'focus treatment uses the two-pixel focus-ring token',
  },
  {
    pattern:
      /(?:bg|text|border|ring|divide)-(?:primary|info|success|warning|danger|merged|draft)\/(?:\d+|\[[^\]]+\])/,
    hit: 'className="bg-primary/10"',
    allow: TONE_ALPHA_ALLOW,
    why: 'tone alpha is owned by tintClasses and solid button hover treatment',
  },
  {
    pattern: /hover:bg-(?:muted(?:\/(?:\d+|\[[^\]]+\]))?|foreground\/(?:\d+|\[[^\]]+\]))/,
    hit: 'className="hover:bg-muted/50"',
    allow: NO_ALLOW,
    why: 'interactive hover surfaces use the shared hover overlay',
  },
  {
    pattern:
      /(?:bg-(?:muted|subtle|background|elevated|foreground)|(?:bg|border)-(?:muted|faint|disabled)-foreground|border-foreground|border-soft|divide-border-soft)\/(?:\d+|\[[^\]]+\])|bg-(?:black|white)\/|shadow-2xl|rgba\(/,
    hit: 'className="bg-muted/40"',
    allow: NO_ALLOW,
    why: 'neutral surfaces use the opaque ramp or named overlays and shadows',
  },
  {
    pattern:
      /\b(?:bg|text|border|ring|fill|stroke|from|via|to|outline|decoration|divide|shadow|caret|accent)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/,
    hit: 'className="bg-red-500"',
    allow: NO_ALLOW,
    why: 'colour comes from theme tokens, never the raw Tailwind palette',
  },
  {
    pattern: /\b(?:LoaderCircle|Loader2|animate-spin)\b/,
    hit: 'className="animate-spin"',
    allow: NO_ALLOW,
    why: 'spinners are forbidden: loading is a skeleton, running is a moving border',
  },
  {
    pattern: /\banimate-(?:pulse|ping)\b/,
    hit: 'className="animate-pulse"',
    allow: ['packages/ui/src/components/Skeleton.tsx'],
    why: 'standing motion is the registered soft pulse; only the skeleton pulses to load',
  },
  {
    pattern: /<select\b|\bSelect\b[^'"`]*\bfrom '@goodboy\/ui'|^\s*Select,\s*$|components\/Select'/,
    hit: '<select value={value}>',
    allow: NO_ALLOW,
    why: 'a value picker is a Listbox: the native select ignores theme, density and keyboard',
  },
  {
    pattern: /\bz-\[/,
    hit: 'className="z-[60]"',
    allow: NO_ALLOW,
    why: 'global layers use the named z-index tokens',
  },
  {
    pattern: /(?<![\w-])(?:[\w-]+:)*z-(?:4[1-9]|[5-9]\d|\d{3,})(?![\w-])/,
    hit: 'className="z-50"',
    allow: NO_ALLOW,
    why: 'a layer above the content takes a named z-index token (z-studio, z-drag, z-popover, z-boot), never a bare number',
  },
  {
    pattern:
      /^(?=.*\bz-(?:popover|toast|command-palette)(?![\w-]))(?=.*(?<![\w:-])bg-(?!(?:floating|hover|selected|transparent)(?![\w-])))/,
    hit: 'className="z-popover bg-elevated"',
    allow: NO_ALLOW,
    why: 'floating layers sit on the floating surface',
  },
  {
    pattern: /(?<![\w-])(?:bg|from|via|to)-chrome(?![\w-])/,
    hit: 'className="bg-chrome"',
    allow: [
      'packages/ui/src/components/AppShell.tsx',
      'apps/desktop/src/app/components/MockScene/scenes/DesignScaleScene.tsx',
      'packages/ui/src/components/StudioRailLayout.tsx',
      'apps/desktop/src/shared/components/StudioShell/DetachedStudio.tsx',
      'apps/desktop/src/app/components/StudioFrame/index.tsx',
    ],
    why: 'the chrome surface frames the app: the shell under its top bar and sidebar column, the footer, a studio and its rail, and the scale scene that draws the frame',
  },
  {
    pattern: /(?<![\w-])bg-surround(?![\w-])/,
    hit: 'className="bg-surround"',
    allow: [
      'apps/desktop/src/app/components/MockScene/demo/DemoPlayground.tsx',
      'apps/desktop/src/app/components/MockScene/demo/DemoSpotlight.tsx',
    ],
    why: 'the surround is the demo page around the app frame, darker than any app surface so the frame reads as a window',
  },
  {
    pattern: /(?<![\w-])bg-backdrop(?![\w-])/,
    hit: 'className="bg-backdrop"',
    allow: [
      'packages/ui/src/components/AppShell.tsx',
      'apps/desktop/src/app/components/MockScene/scenes/u42/SidebarFrameColumn.tsx',
    ],
    why: 'the window backdrop is painted once, on the app shell (or a scene that stands in for it), behind the top bar and the sidebar column',
  },
  {
    pattern: /(?<![\w-])bg-backdrop-cover(?![\w-])/,
    hit: 'className="bg-backdrop-cover"',
    allow: [
      'apps/desktop/src/app/components/BootSplash/BootCover.tsx',
      'apps/desktop/src/app/components/BootSplash/index.tsx',
      'apps/desktop/src/app/components/BootSplash/NewerDatabaseScreen.tsx',
      'apps/desktop/src/features/onboarding/OnboardingWizard/WizardFrame.tsx',
    ],
    why: 'the cover backdrop paints the boot splash, its error screens and the Welcome cover that follows, so the handoff has no seam',
  },
  {
    pattern: /\bduration-\[/,
    hit: 'className="duration-[250ms]"',
    allow: NO_ALLOW,
    why: 'durations use the numeric scale, never an arbitrary value',
  },
  {
    pattern:
      /(?<![\w:$.{-])rounded(?=['"`]|\s+(?:[\w:[\]/.-]*-[\w\]/.-]|border\b|flex\b|block\b|grid\b|truncate\b|inline\b|hidden\b|shadow\b|relative\b|absolute\b|transition\b))|\brounded-\[/,
    hit: 'className="rounded border"',
    allow: NO_ALLOW,
    why: 'radius comes from the sm, md, lg and full steps',
  },
  {
    pattern: /(?<![\w-])(?:[\w-]+:)*rounded(?:-[trblse]{1,2})?-(?:xs|xl|2xl|3xl)(?![\w-])/,
    hit: 'className="rounded-xl"',
    allow: NO_ALLOW,
    why: 'radius stays on the concentric sm, md, lg and frame steps',
  },
  {
    pattern: /(?<![\w-])(?:[\w-]+:)*font-(?:bold|extrabold|black)(?![\w-])/,
    hit: 'className="font-bold"',
    allow: NO_ALLOW,
    why: 'weights stop at 600: text-heading, text-title or font-semibold',
  },
  {
    pattern:
      /(?<![\w-])(?:[\w-]+:)*text-(?:\[[\d.]+(?:px|rem)\]|3xs|2xs|xs|sm|base|lg|xl|[2-9]xl)(?![\w-])/,
    hit: 'className="text-sm"',
    allow: NO_ALLOW,
    why: 'type takes a role: text-ui, text-meta, text-chip, text-body, text-title; only em sizes relative to prose stay arbitrary',
  },
  {
    pattern: /(?<![\w-])(?:[\w-]+:)*shadow-\[/,
    hit: 'className="shadow-[0_0_0_1px_red]"',
    allow: ['apps/desktop/src/features/diff/lib/lineTone.ts'],
    why: 'shadows come from the elevation levels; only the diff line rail paints an inset edge',
  },
  {
    pattern:
      /(?<![\w&#])#(?=[0-9a-fA-F]*[a-fA-F])(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/,
    hit: "const edge = '#ff8800';",
    allow: [
      'apps/desktop/src/features/wireframes/wireframePalette.ts',
      'apps/desktop/src/app/components/MockScene/scenes/artifactSeed.ts',
      'apps/desktop/src/app/components/MockScene/scenes/InboxScene.tsx',
      'apps/desktop/src/app/components/MockScene/scenes/brand/CompareScene.tsx',
      'apps/desktop/src/app/components/MockScene/scenes/brand/kickoffIssues.ts',
      'apps/desktop/src/shared/lib/highlight/theme.ts',
    ],
    why: 'raw colour lives only in the xterm, wireframe, seeded label and highlight sentinel quarantines',
  },
] satisfies ReadonlyArray<Rule>;

const listSourceFiles = ({ dir, files = [] }: { dir: string; files?: string[] }): string[] => {
  for (const entry of readdirSync(dir)) {
    if (SKIP_SEGMENTS.has(entry)) {
      continue;
    }
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      listSourceFiles({ dir: full, files });
      continue;
    }
    if (entry.includes('.test.')) {
      continue;
    }
    if (entry.endsWith('.ts') || entry.endsWith('.tsx')) {
      files.push(full);
    }
  }
  return files;
};

const STYLES = join(REPO_ROOT, 'apps', 'desktop', 'src', 'styles.css');
const COLOR_CLASS =
  /(?<![\w\-,[])((?:[\w-]+:)*)(bg|text|border|ring|divide|fill|stroke)-(?:(?:[trblxyse])-)?([a-z][a-z0-9-]*)(?:\/[\w.[\]]+)?(?![\w-])/g;
const BORDER_SIDE = /^[trblxyse](?:-\d+)?$/;
const COLOR_KEYWORDS = new Set([
  'current',
  'transparent',
  'inherit',
  'white',
  'black',
  'none',
  'image',
  'gradient-to-t',
  'gradient-to-r',
  'gradient-to-b',
  'gradient-to-l',
  'xs',
  'sm',
  'base',
  'lg',
  'xl',
  'left',
  'center',
  'right',
  'ellipsis',
  'balance',
  'dashed',
  'dotted',
  'solid',
  'collapse',
  'separate',
  'spacing-0',
  'box',
  'inset',
]);

const definedColorNames = (): ReadonlySet<string> => {
  const css = readFileSync(STYLES, 'utf8');
  const tokens = [...css.matchAll(/--(?:color|text)-([a-z0-9]+(?:-[a-z0-9]+)*):/g)].map((match) =>
    String(match[1]),
  );
  const utilities = [...css.matchAll(/(?:@utility\s+|^\.)[a-z]+-([a-z0-9-]+)\s*\{/gm)].map(
    (match) => String(match[1]),
  );
  return new Set([...tokens, ...utilities, ...COLOR_KEYWORDS]);
};

describe('token boundaries', () => {
  it('resolves every colour class to a defined token', () => {
    const defined = definedColorNames();
    const offenders: string[] = [];
    for (const root of SOURCE_ROOTS) {
      for (const file of listSourceFiles({ dir: root })) {
        const path = relative(REPO_ROOT, file).split(sep).join('/');
        readFileSync(file, 'utf8')
          .split('\n')
          .forEach((line, index) => {
            for (const match of line.matchAll(COLOR_CLASS)) {
              const name = String(match[3]);
              if (!defined.has(name) && !BORDER_SIDE.test(name)) {
                offenders.push(`${path}:${index + 1} ${match[2]}-${name}`);
              }
            }
          });
      }
    }
    expect(offenders, offenders.join('\n')).toEqual([]);
  });

  it.each(RULES)('catches its own sample: $why', ({ pattern, hit }) => {
    expect(pattern.test(hit)).toBe(true);
  });

  it.each(RULES)('$why', ({ pattern, allow }) => {
    const offenders: string[] = [];
    for (const root of SOURCE_ROOTS) {
      for (const file of listSourceFiles({ dir: root })) {
        const path = relative(REPO_ROOT, file).split(sep).join('/');
        if (allow.includes(path)) {
          continue;
        }
        readFileSync(file, 'utf8')
          .split('\n')
          .forEach((line, index) => {
            if (pattern.test(line)) {
              offenders.push(`${path}:${index + 1} ${line.trim()}`);
            }
          });
      }
    }
    expect(offenders, offenders.join('\n')).toEqual([]);
  });
});
