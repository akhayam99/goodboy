// @vitest-environment node
import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { RETIRED_NAMES } from './retiredNames';
import { COPY_PROPS } from './copyProps';
import { scanCopy, scanSubjectCopy } from './scanCopy';
import type { CopyString } from './scanCopySource';
import { scanDescriptionExtras } from './scanDescriptionExtras';
import { scanDescriptionExtrasSource } from './scanDescriptionExtrasSource';
import { failOnSlack } from './failOnSlack';

const BASELINE_PATH = join(__dirname, 'copy-budget.baseline.json');
const IS_UPDATING = process.env.GOODBOY_UPDATE_BASELINE === '1';

const MAX_WORDS = 13;
const MAX_DESCRIPTION_CHARACTERS = 60;
const DESCRIPTION_PROPS: ReadonlySet<string> = new Set([
  'description',
  'hint',
  'help',
  'body',
  'constant',
]);
const DESCRIPTION_POINTER = /\b(?:is in|are in|lives? in|see)\b/i;
const DESCRIPTION_INSIDE = /\b(?:ids?|flags?|keychain|subprocess(?:es)?|orchestrator)\b/i;
const DESCRIPTION_TWO_FACTS = /[.!?] [A-Z]/;
const HINT_HOSTS: ReadonlySet<string> = new Set([
  'StudioWidget',
  'Band',
  'StatCard',
  'SectionHeader',
  'PickerSection',
]);
const LONG_PROPS: ReadonlySet<string> = new Set(['description', 'hint', 'help', 'meta', 'body']);
const SENTENCE_PROPS: ReadonlySet<string> = new Set([
  'description',
  'hint',
  'help',
  'body',
  'tooltip',
]);
const POSITION_PHRASE =
  /\b(shows? up here|lands? here|land here|appears? here|(?:is|are) (?:kept|listed|recorded|shown) here|moves? to the left|moves? to the right|above|below)\b/i;
const FIRST_PERSON = /\b(I|I'm|I'll|I've|we|we're|we'll|our|let's)\b|\b(?:We|Our|Let's)\b/;
const GOODBOY_VERBS = [
  'is',
  'are',
  'was',
  'were',
  'will',
  'can',
  'could',
  'did',
  'does',
  'has',
  'had',
  'never',
  'only',
  'still',
  'also',
  'already',
  'always',
  'cannot',
  'adds',
  'asks',
  'builds',
  'checks',
  'cleans',
  'closed',
  'commits',
  'copies',
  'detects',
  'drops',
  'estimates',
  'fetches',
  'finds',
  'found',
  'follows',
  'gives',
  'handles',
  'hands',
  'hears',
  'hides',
  'hit',
  'keeps',
  'knew',
  'knows',
  'left',
  'lets',
  'links',
  'listens',
  'lists',
  'loads',
  'looks',
  'made',
  'makes',
  'marks',
  'merges',
  'moves',
  'needs',
  'notices',
  'offers',
  'opens',
  'pauses',
  'picks',
  'places',
  'posts',
  'publishes',
  'pushes',
  'puts',
  'quit',
  'reads',
  'rebases',
  'reconnects',
  'removes',
  'replies',
  'reports',
  'resolves',
  'restores',
  'retries',
  'reviews',
  'runs',
  'saves',
  'scans',
  'searches',
  'sees',
  'sends',
  'shares',
  'shows',
  'skips',
  'sounds',
  'stashes',
  'started',
  'starts',
  'stays',
  'stopped',
  'stops',
  'stores',
  'switches',
  'syncs',
  'takes',
  'tells',
  'treats',
  'tries',
  'turns',
  'updates',
  'uses',
  'waits',
  'warns',
  'watches',
  'writes',
];
const GOODBOY_SUBJECT = new RegExp(
  `(?<!\\bWhat )\\bGoodboy (?:${GOODBOY_VERBS.join('|')}|[a-z]+n(?:'|&apos;)t)\\b`,
);
const GOODBOY_SUBJECT_ALLOWED_PATHS =
  /^(?:features\/(?:chat\/spawn-from-comment|history\/pushFixBrief|resolve\/pendingPublicationBrief|session\/ask\/buildAskSystemPrompt|artifacts\/artifactConversationAttachment)|store\/slices\/(?:project-mounts\/scopeGuard|turn\/integrationsGuard))\.tsx?$/;
const GOODBOY_SUBJECT_ALLOWED_SENTENCES: ReadonlyArray<{
  readonly path: string;
  readonly sentence: string;
}> = [
  {
    path: 'features/onboarding/OnboardingWizard/steps/AgentsStep.tsx',
    sentence: 'Goodboy pushes nothing until you say so.',
  },
  {
    path: 'features/session/agent-kind.ts',
    sentence: 'a Goodboy plan is a short document',
  },
  {
    path: 'features/session/mountQueryBridge/index.ts',
    sentence: 'the request was created but Goodboy could not read it back',
  },
];
const OPTION_PROPS: ReadonlySet<string> = new Set([
  'label',
  'actionLabel',
  'confirmLabel',
  'shortLabel',
  'short',
  'aria-label',
  'ariaLabel',
]);
const OPTION_FIRST_PERSON = /\bmyself\b/i;
const BUTTON_RETRY = /\btry (?:the push )?again\b/i;
const WAITING_TITLE = /\b(?:waiting for you|waits on you|waiting for your (?:OK|answer))\b/i;
const TITLE_PROPS: ReadonlySet<string> = new Set(['title', 'label', 'word', 'short', 'phrase']);
const BRAND_LOWERCASE = ['pnpm', 'npm', 'gh', 'git'];

type Rule = {
  readonly id: string;
  readonly fix: string;
  readonly matches: (copy: CopyString) => boolean;
  readonly isDescriptionRule?: boolean;
};

const inCopyProp = (copy: CopyString): boolean => copy.prop !== null && COPY_PROPS.has(copy.prop);

type CopyParams = {
  readonly copy: CopyString;
};

const isDescription = ({ copy }: CopyParams): boolean =>
  copy.prop !== null && DESCRIPTION_PROPS.has(copy.prop);

type RuleBody = Omit<Rule, 'isDescriptionRule'>;

const DESCRIPTION_BODIES: ReadonlyArray<RuleBody> = [
  {
    id: 'description-long',
    fix: `cut to ${MAX_DESCRIPTION_CHARACTERS} characters or fewer, one line; the rest goes in the Guide or a tooltip`,
    matches: (copy) => isDescription({ copy }) && copy.text.length > MAX_DESCRIPTION_CHARACTERS,
  },
  {
    id: 'description-pointer',
    fix: 'never say where a thing is ("is in", "lives in", "see"); the page that owns it shows it',
    matches: (copy) => isDescription({ copy }) && DESCRIPTION_POINTER.test(copy.text),
  },
  {
    id: 'description-inside',
    fix: 'never say how it works inside (id, flag, keychain, subprocess, orchestrator)',
    matches: (copy) => isDescription({ copy }) && DESCRIPTION_INSIDE.test(copy.text),
  },
  {
    id: 'description-two-facts',
    fix: 'one fact per description; move the second sentence to the Guide',
    matches: (copy) => isDescription({ copy }) && DESCRIPTION_TWO_FACTS.test(copy.text),
  },
  {
    id: 'description-section-hint',
    fix: 'drop the hint: a section or widget names its data, it does not explain the page',
    matches: (copy) =>
      copy.prop === 'hint' && copy.element !== undefined && HINT_HOSTS.has(copy.element),
  },
  {
    id: 'empty-state-repeats-action',
    fix: 'an empty state says what the thing is; its button already says what to do',
    matches: (copy) => copy.prop === 'empty-state',
  },
];

const DESCRIPTION_RULES: ReadonlyArray<Rule> = DESCRIPTION_BODIES.map((rule): Rule => ({
  ...rule,
  isDescriptionRule: true,
}));

const RULES: ReadonlyArray<Rule> = [
  {
    id: 'long-help',
    fix: `cut to ${MAX_WORDS} words or fewer; one fact per line`,
    matches: (copy) =>
      copy.prop !== null && LONG_PROPS.has(copy.prop) && copy.text.split(/\s+/).length > MAX_WORDS,
  },
  {
    id: 'position-phrase',
    fix: 'drop the position phrase; the layout says where it is',
    matches: (copy) => POSITION_PHRASE.test(copy.text),
  },
  {
    id: 'first-person',
    fix: 'say what the app shows, not who says it',
    matches: (copy) =>
      (inCopyProp(copy) && FIRST_PERSON.test(copy.text)) ||
      (copy.prop !== null && OPTION_PROPS.has(copy.prop) && OPTION_FIRST_PERSON.test(copy.text)),
  },
  {
    id: 'goodboy-subject',
    fix: 'say what happens or what the user can do, with the app or nobody as the subject',
    matches: (copy) =>
      !GOODBOY_SUBJECT_ALLOWED_PATHS.test(copy.path) &&
      !GOODBOY_SUBJECT_ALLOWED_SENTENCES.some(
        ({ path, sentence }) => path === copy.path && copy.text.includes(sentence),
      ) &&
      GOODBOY_SUBJECT.test(copy.text),
  },
  {
    id: 'lowercase-start',
    fix: 'open the sentence with a capital',
    matches: (copy) =>
      copy.prop !== null &&
      SENTENCE_PROPS.has(copy.prop) &&
      copy.hasLeadingExpression !== true &&
      /^[a-z]/.test(copy.text) &&
      !BRAND_LOWERCASE.some((brand) => copy.text.startsWith(`${brand} `)),
  },
  ...RETIRED_NAMES.map((retired): Rule => ({
    id: `retired-${retired.id}`,
    fix: `say "${retired.use}" instead`,
    matches: (copy) => {
      if (retired.allowedPaths?.test(copy.path) === true) {
        return false;
      }
      if (retired.id === 'folders-noun' && copy.isConditionalBranch === true) {
        return false;
      }
      if (retired.id === 'try-again' && copy.prop !== null && OPTION_PROPS.has(copy.prop)) {
        return BUTTON_RETRY.test(copy.text);
      }
      if (
        retired.id === 'waiting-for-you-title' &&
        copy.prop !== null &&
        TITLE_PROPS.has(copy.prop)
      ) {
        return WAITING_TITLE.test(copy.text);
      }
      return retired.pattern.test(copy.text);
    },
  })),
  ...DESCRIPTION_RULES,
];

type Counts = Record<string, Record<string, number>>;

const SUBJECT_RULE_ID = 'goodboy-subject';

const branchesOf = (copies: ReadonlyArray<CopyString>): ReadonlyArray<CopyString> =>
  copies.flatMap((copy): ReadonlyArray<CopyString> => {
    if (copy.isConditionalBranch !== true) {
      return [copy];
    }
    return [/\s/.test(copy.text) ? { ...copy, prop: null } : copy];
  });

type RuleParams = {
  readonly rule: Rule;
};

type IdParams = {
  readonly id: string;
};

type DescriptionParams = {
  readonly text: string;
  readonly prop?: string;
};

const measure = (): Counts => {
  const strings = branchesOf(scanCopy());
  const subjectStrings = branchesOf(scanSubjectCopy());
  const descriptionStrings = [...strings, ...scanDescriptionExtras()];
  const poolOf = ({ rule }: RuleParams): ReadonlyArray<CopyString> => {
    if (rule.id === SUBJECT_RULE_ID) {
      return subjectStrings;
    }
    return rule.isDescriptionRule === true ? descriptionStrings : strings;
  };
  return Object.fromEntries(
    RULES.map((rule) => [
      rule.id,
      poolOf({ rule })
        .filter(rule.matches)
        .reduce<Record<string, number>>((byPath, copy) => {
          byPath[copy.path] = (byPath[copy.path] ?? 0) + 1;
          return byPath;
        }, {}),
    ]),
  );
};

const sorted = (counts: Counts): Counts =>
  Object.fromEntries(
    Object.entries(counts).map(([id, byPath]) => [
      id,
      Object.fromEntries(Object.entries(byPath).sort(([a], [b]) => a.localeCompare(b))),
    ]),
  );

const readBaseline = (): Counts => JSON.parse(readFileSync(BASELINE_PATH, 'utf8'));

describe('on-screen copy stays short and plain', () => {
  it.each(['Sync and try again', 'Try the push again'])(
    'catches the retry phrase inside a button: %s',
    (text) => {
      const rule = RULES.find(({ id }) => id === 'retired-try-again');
      expect(rule?.matches({ path: 'Harborline.tsx', line: 1, prop: 'label', text })).toBe(true);
      expect(
        rule?.matches({
          path: 'Harborline.tsx',
          line: 1,
          prop: 'body',
          text: `Check it. ${text}.`,
        }),
      ).toBe(false);
    },
  );

  it('catches a counted waiting title and leaves a reason sentence alone', () => {
    const rule = RULES.find(({ id }) => id === 'retired-waiting-for-you-title');
    expect(
      rule?.matches({ path: 'Harborline.ts', line: 1, prop: 'word', text: '3 waiting for you' }),
    ).toBe(true);
    expect(
      rule?.matches({
        path: 'Harborline.ts',
        line: 1,
        prop: 'sentence',
        text: 'The agent is waiting for your answer.',
      }),
    ).toBe(false);
  });

  it('leaves a plain-folder noun in a conditional label alone', () => {
    const rule = RULES.find(({ id }) => id === 'retired-folders-noun');
    const copy = { path: 'Harborline.tsx', line: 1, prop: 'label', text: 'Folders' };
    expect(rule?.matches(copy)).toBe(true);
    expect(rule?.matches({ ...copy, isConditionalBranch: true })).toBe(false);
  });

  it.each(['Resolve myself', 'Fix it myself'])('catches the self verb in an option: %s', (text) => {
    const rule = RULES.find(({ id }) => id === 'first-person');
    expect(rule?.matches({ path: 'Harborline.ts', line: 1, prop: 'label', text })).toBe(true);
  });

  it.each([
    'Goodboy pushes, agents never do.',
    'Goodboy is still resolving this pull request.',
    "Goodboy can't read this checkout",
    'Fires while Goodboy is open.',
    'Goodboy found git in Harborline.',
  ])('catches Goodboy as the subject: %s', (text) => {
    const rule = RULES.find(({ id }) => id === 'goodboy-subject');
    expect(rule?.matches({ path: 'features/Harborline.tsx', line: 1, prop: 'body', text })).toBe(
      true,
    );
  });

  it.each([
    'Open Goodboy on your iPhone.',
    "Restart Goodboy if `cursor-agent` isn't found after install.",
    'Goodboy for iPhone is in private testing.',
    '% from Goodboy sessions',
    'Allow Goodboy in System Settings.',
    'What Goodboy sends',
  ])('leaves Goodboy as an object or a name alone: %s', (text) => {
    const rule = RULES.find(({ id }) => id === 'goodboy-subject');
    expect(rule?.matches({ path: 'features/Harborline.tsx', line: 1, prop: 'body', text })).toBe(
      false,
    );
  });

  it('allows one sentence in the Agents step and no other Goodboy subject there', () => {
    const rule = RULES.find(({ id }) => id === 'goodboy-subject');
    const path = 'features/onboarding/OnboardingWizard/steps/AgentsStep.tsx';
    const allowed = 'One goal in, a reviewed branch out. Goodboy pushes nothing until you say so.';
    expect(rule?.matches({ path, line: 1, prop: 'line', text: allowed })).toBe(false);
    expect(
      rule?.matches({ path, line: 2, prop: 'line', text: 'Goodboy reads every file you open.' }),
    ).toBe(true);
  });

  it.each(['shared/utils/Harborline.ts', 'store/slices/storage/Harborline.ts'])(
    'scans a Goodboy subject outside the component folders: %s',
    (path) => {
      expect(scanSubjectCopy().length).toBeGreaterThan(scanCopy().length);
      const rule = RULES.find(({ id }) => id === 'goodboy-subject');
      expect(rule?.matches({ path, line: 1, prop: 'body', text: 'Goodboy can free 4 GB.' })).toBe(
        true,
      );
    },
  );

  it.each(['shared/utils/afterMergeCopy.ts', 'store/slices/storage/evaluateStorageNudge.ts'])(
    'reads a string of %s in the subject scan',
    (path) => {
      expect(scanSubjectCopy().some((copy) => copy.path === path)).toBe(true);
      expect(scanCopy().some((copy) => copy.path === path)).toBe(false);
    },
  );

  it('narrows the agent-read allow-list to one sentence in the files that mix', () => {
    const rule = RULES.find(({ id }) => id === 'goodboy-subject');
    const path = 'features/session/agent-kind.ts';
    expect(
      rule?.matches({
        path,
        line: 1,
        prop: 'label',
        text: 'a Goodboy plan is a short document a person approves in one read.',
      }),
    ).toBe(false);
    expect(
      rule?.matches({ path, line: 2, prop: 'label', text: 'Goodboy reads every file you open.' }),
    ).toBe(true);
  });

  it('leaves a text the agent reads alone', () => {
    const rule = RULES.find(({ id }) => id === 'goodboy-subject');
    const text = 'Goodboy pushes again with its lease checks when you finish.';
    expect(
      rule?.matches({ path: 'features/history/pushFixBrief.ts', line: 1, prop: null, text }),
    ).toBe(false);
  });

  it.each(['Move my work', 'For me', 'All my repositories'])(
    'leaves a possessive label alone: %s',
    (text) => {
      const rule = RULES.find(({ id }) => id === 'first-person');
      expect(rule?.matches({ path: 'Harborline.ts', line: 1, prop: 'label', text })).toBe(false);
    },
  );

  const ruleOf = ({ id }: IdParams): Rule | undefined => RULES.find((rule) => rule.id === id);
  const descriptionCopy = ({ text, prop = 'description' }: DescriptionParams): CopyString => ({
    path: 'features/Harborline.tsx',
    line: 1,
    prop,
    text,
  });

  it.each([
    ['description-long', 'A small window offers to transcribe when a call starts, then stops.'],
    ['description-pointer', 'Run defaults are in Workflows.'],
    ['description-pointer', 'See the Guide.'],
    ['description-inside', 'Kept in your keychain.'],
    ['description-inside', 'Sends the session id to the subprocess.'],
    ['description-two-facts', 'Reads the calendar. Never sends it.'],
  ])('flags %s in a description: %s', (id, text) => {
    expect(ruleOf({ id })?.matches(descriptionCopy({ text }))).toBe(true);
    expect(ruleOf({ id })?.matches(descriptionCopy({ text, prop: 'label' }))).toBe(false);
  });

  it.each([
    'A small window offers to transcribe when a call starts.',
    'Stored in your Mac.',
    'Only calendars you choose.',
  ])('leaves a short one-fact description alone: %s', (text) => {
    const flagged = DESCRIPTION_RULES.filter((rule) => rule.matches(descriptionCopy({ text })));

    expect(flagged.map((rule) => rule.id)).toEqual([]);
  });

  it('flags a hint on a section or widget and leaves a hint elsewhere', () => {
    const rule = ruleOf({ id: 'description-section-hint' });
    const hint = descriptionCopy({ text: 'Hours', prop: 'hint' });

    expect(rule?.matches({ ...hint, element: 'StudioWidget' })).toBe(true);
    expect(rule?.matches({ ...hint, element: 'Input' })).toBe(false);
  });

  it('reads a help constant that carries no prop', () => {
    const found = scanDescriptionExtrasSource({
      path: 'features/Harborline.ts',
      text: "export const CALL_CHIP_HELP = 'A small window over every app before a call.';",
    });

    expect(found).toEqual([
      expect.objectContaining({ prop: 'constant', text: expect.stringContaining('small window') }),
    ]);
    expect(
      scanDescriptionExtrasSource({
        path: 'features/Harborline.ts',
        text: "export const PAGE_SIZE = 'twenty five';",
      }),
    ).toEqual([]);
  });

  it('flags an empty state whose text repeats its button', () => {
    const repeat = scanDescriptionExtrasSource({
      path: 'features/Harborline.tsx',
      text: `export const A = () => (
        <EmptyState title="No projects" description="Add a project to start." action={<Button>Add project</Button>} />
      );`,
    });
    const clean = scanDescriptionExtrasSource({
      path: 'features/Harborline.tsx',
      text: `export const A = () => (
        <EmptyState title="No projects" description="Projects hold your repositories." action={<Button>Add project</Button>} />
      );`,
    });

    expect(repeat.map((copy) => copy.prop)).toEqual(['empty-state']);
    expect(clean).toEqual([]);
  });

  const measured = measure();

  if (IS_UPDATING) {
    writeFileSync(BASELINE_PATH, `${JSON.stringify(sorted(measured), null, 2)}\n`);
  }

  it('adds no long, positional, first-person, lowercase or retired copy outside the baseline', () => {
    const baseline = readBaseline();
    failOnSlack({ current: measured, baseline });
    const grown = RULES.flatMap((rule) =>
      Object.entries(measured[rule.id] ?? {}).flatMap(([path, count]) => {
        const allowed = baseline[rule.id]?.[path] ?? 0;
        return count > allowed
          ? [`  - ${rule.id} ${path}: ${count} (baseline ${allowed}), ${rule.fix}`]
          : [];
      }),
    );

    if (grown.length > 0) {
      throw new Error(
        `Copy budget grew. docs/tone-of-voice.md lists the rules. A cleanup that lowers a ` +
          `count is regenerated by the baseline owner with GOODBOY_UPDATE_BASELINE=1.\n\n${grown.join('\n')}`,
      );
    }
    expect(grown).toEqual([]);
  });

  it.each([
    'Finished sessions appear here: what shipped.',
    'Create the pull request, it appears here',
    'Plans and reports are kept here.',
    'Issues assigned to you are listed here.',
    'Plans and pull requests are recorded here.',
    'Pull requests are shown here.',
    'The reply shows up here.',
  ])('the position phrase knows "%s"', (text) => {
    expect(POSITION_PHRASE.test(text)).toBe(true);
  });

  it.each([
    'This file is too large to show here. Open it to see it.',
    'Plans, reports and wireframes from this session become artifacts.',
    'Files that differ from main are listed when they change.',
  ])('the position phrase leaves "%s" alone', (text) => {
    expect(POSITION_PHRASE.test(text)).toBe(false);
  });

  it.runIf(process.env.RATCHET_CLOSE === '1')(
    'has no baseline count above what is measured',
    () => {
      const baseline = readBaseline();
      const stale = Object.entries(baseline).flatMap(([id, byPath]) =>
        Object.entries(byPath).flatMap(([path, allowed]) => {
          const count = measured[id]?.[path] ?? 0;
          return count < allowed ? [`${id} ${path}: baseline ${allowed}, now ${count}`] : [];
        }),
      );

      expect(stale).toEqual([]);
    },
  );
});
