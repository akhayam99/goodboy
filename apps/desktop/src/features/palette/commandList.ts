import { parseQuery } from '../quick-actions/grammar';
import { ACTION_GROUPS, type ActionGroup } from '../actions/types';
import type { PhraseKind, PhraseStrength } from '../voice/phraseKindOf';
import { recentKeys, type FrecencyState } from './frecency';
import { isDanger, rankSessionVerbs, type PaletteTier } from './paletteTiers';
import { rankCandidates, type Ranked } from './rank';
import { foldText } from '../search/findInView/foldText';
import type { PaletteEntry, PaletteKind } from './types';

export type CommandRow = {
  readonly item: PaletteEntry;
  readonly positions: ReadonlyArray<number>;
};

export type CommandSection = {
  readonly title: string | null;
  readonly rows: ReadonlyArray<CommandRow>;
};

type Params = {
  readonly query: string;
  readonly entries: ReadonlyArray<PaletteEntry>;
  readonly scopeVerbs: ReadonlyArray<PaletteEntry>;
  readonly scopeTitle: string | null;
  readonly scopeKey: string | null;
  readonly parentVerbs: ReadonlyArray<PaletteEntry>;
  readonly parentTitle: string | null;
  readonly frecency: FrecencyState;
  readonly now: number;
  readonly asks?: ReadonlyArray<PaletteEntry>;
  readonly tier?: PaletteTier | null;
  readonly isScopeSession?: boolean;
  readonly allActions?: PaletteEntry | null;
  readonly next?: ReadonlyArray<PaletteEntry>;
  readonly needsYou?: ReadonlyArray<PaletteEntry>;
  readonly extra?: ReadonlyArray<PaletteEntry>;
  readonly voicePhraseOf?: VoicePhraseOf | null;
};

type VoicePhrase = {
  readonly entry: PaletteEntry;
  readonly strength: PhraseStrength;
  readonly kind: PhraseKind;
  readonly isAnswerable: boolean;
};

type VoicePhraseParams = {
  readonly hasSearchResults: boolean;
  readonly hasMatch: boolean;
};

export type VoicePhraseOf = (params: VoicePhraseParams) => VoicePhrase | null;

type ActionsParams = {
  readonly query: string;
  readonly verbs: ReadonlyArray<PaletteEntry>;
  readonly frecency: FrecencyState;
  readonly now: number;
};

const RECENT_LIMIT = 5;

const JUMP_TO_TITLE = 'Go to';

const TOP_MATCH_COUNT = 3;

type TopMatchParams = {
  readonly rows: ReadonlyArray<Ranked<PaletteEntry>>;
  readonly query: string;
};

const hasTopMatch = ({ rows, query }: TopMatchParams): boolean => {
  const needle = foldText({ text: query.trim() }).folded;
  if (needle === '') {
    return false;
  }
  return rows
    .slice(0, TOP_MATCH_COUNT)
    .some((row) =>
      [row.item.label, ...(row.item.secondary ?? [])].some((field) =>
        foldText({ text: field }).folded.includes(needle),
      ),
    );
};

const QUESTION_WORDS = 4;

type DefaultKeyParams = {
  readonly query: string;
  readonly rows: ReadonlyArray<CommandRow>;
  readonly askKeys: ReadonlySet<string>;
};

export const defaultCommandKey = ({ query, rows, askKeys }: DefaultKeyParams): string | null => {
  const first = rows[0]?.item.key ?? null;
  const next = rows.find((row) => !askKeys.has(row.item.key))?.item.key ?? null;
  if (first === null || !askKeys.has(first) || next === null) {
    return first;
  }
  const text = query.trim();
  const isQuestion = text.endsWith('?') || text.split(/\s+/).length >= QUESTION_WORDS;
  return isQuestion ? first : next;
};

const RESULT_LIMIT = 50;

const RECENT_KINDS: ReadonlySet<PaletteKind> = new Set<PaletteKind>([
  'session',
  'agent',
  'artifact',
  'workspace',
]);

const EMPTY_SECTION_KINDS: ReadonlyArray<readonly [string, ReadonlySet<PaletteKind>]> = [
  ['Go to', new Set<PaletteKind>(['goto'])],
  ['Create', new Set<PaletteKind>(['create'])],
  ['App', new Set<PaletteKind>(['action', 'help'])],
];

const NEXT_TITLE = 'Next';

const NEEDS_YOU_TITLE = 'Needs you';

const GROUP_TITLES: Readonly<Record<ActionGroup, string>> = {
  next: 'Next',
  open: 'Open',
  act: 'Act',
  copy: 'Copy and export',
  stop: 'Stop',
  danger: 'Danger',
};

const plain = (item: PaletteEntry): CommandRow => ({ item, positions: [] });

const isRunnable = (entry: PaletteEntry): boolean => entry.isBlocked !== true;

const isScopeOpen = (entry: PaletteEntry): boolean =>
  entry.action !== undefined && entry.action.group === 'open' && entry.action.id.endsWith('.open');

export const buildCommandList = ({
  query,
  entries,
  scopeVerbs,
  scopeTitle,
  scopeKey,
  parentVerbs,
  parentTitle,
  frecency,
  now,
  asks = [],
  tier = null,
  isScopeSession = false,
  allActions = null,
  next = [],
  needsYou = [],
  extra = [],
  voicePhraseOf = null,
}: Params): ReadonlyArray<CommandSection> => {
  const parsed = parseQuery(query);
  const pool = [...scopeVerbs, ...parentVerbs, ...extra, ...entries];
  if (parsed.prefix !== null) {
    const group = parsed.prefix.group;
    const inGroup = pool.filter((entry) => entry.group === group);
    const rows = rankCandidates({
      items: inGroup,
      query: parsed.query,
      frecency,
      now,
      limit: RESULT_LIMIT,
    });
    return [{ title: null, rows }];
  }
  if (parsed.query.length > 0) {
    const rows = rankCandidates({
      items: pool,
      query: parsed.query,
      frecency,
      now,
      limit: RESULT_LIMIT,
    });
    const phrase =
      voicePhraseOf?.({
        hasSearchResults: rows.length > 0,
        hasMatch: hasTopMatch({ rows, query: parsed.query }),
      }) ?? null;
    const isStrong = phrase?.strength === 'strong';
    const isFirst = phrase?.kind === 'do' || phrase?.isAnswerable === true;
    const lead = isStrong && isFirst ? [phrase.entry] : [];
    const afterAsks = isStrong && !isFirst ? [phrase.entry] : [];
    const results =
      phrase?.strength === 'weak'
        ? [...rows.slice(0, TOP_MATCH_COUNT), plain(phrase.entry), ...rows.slice(TOP_MATCH_COUNT)]
        : rows;
    if (asks.length === 0 && lead.length === 0 && afterAsks.length === 0) {
      return [{ title: null, rows: results }];
    }
    return [
      { title: null, rows: [...lead, ...asks, ...afterAsks].map(plain) },
      ...(rows.length === 0 ? [] : [{ title: JUMP_TO_TITLE, rows: results }]),
    ];
  }
  const tiered = ({
    list,
    isRanked,
  }: {
    readonly list: ReadonlyArray<PaletteEntry>;
    readonly isRanked: boolean;
  }): ReadonlyArray<PaletteEntry> =>
    isRanked && tier !== null
      ? [...rankSessionVerbs({ tier, verbs: list }), ...(allActions === null ? [] : [allActions])]
      : list.filter((entry) => isRunnable(entry) && !isScopeOpen(entry) && !isDanger(entry));
  const verbs = tiered({ list: scopeVerbs, isRanked: isScopeSession });
  const parents = tiered({ list: parentVerbs, isRanked: parentVerbs.length > 0 });
  const byKey = new Map(entries.map((entry) => [entry.key, entry] as const));
  const recentEntries = recentKeys({ state: frecency, now, limit: RECENT_LIMIT * 4 })
    .filter((key) => key !== scopeKey)
    .flatMap((key) => {
      const entry = byKey.get(key);
      return entry !== undefined && RECENT_KINDS.has(entry.kind) ? [entry] : [];
    });
  const recents = [
    ...recentEntries.filter((entry) => entry.kind === 'agent'),
    ...recentEntries.filter((entry) => entry.kind !== 'agent'),
  ].slice(0, RECENT_LIMIT);
  const sections: Array<CommandSection> = [
    { title: NEEDS_YOU_TITLE, rows: needsYou.map(plain) },
    { title: NEXT_TITLE, rows: next.map(plain) },
    { title: scopeTitle, rows: verbs.map(plain) },
    { title: parentTitle, rows: parents.map(plain) },
    { title: 'Recent', rows: recents.map(plain) },
    ...EMPTY_SECTION_KINDS.map(([title, kinds]) => ({
      title,
      rows: entries.filter((entry) => kinds.has(entry.kind)).map(plain),
    })),
  ];
  return sections.filter((section) => section.rows.length > 0);
};

export const buildActionList = ({
  query,
  verbs,
  frecency,
  now,
}: ActionsParams): ReadonlyArray<CommandSection> => {
  if (query.trim().length > 0) {
    return [{ title: null, rows: rankCandidates({ items: verbs, query, frecency, now }) }];
  }
  return ACTION_GROUPS.map((group) => ({
    title: GROUP_TITLES[group],
    rows: verbs.filter((entry) => entry.action?.group === group && isRunnable(entry)).map(plain),
  })).filter((section) => section.rows.length > 0);
};

type ChoicesParams = {
  readonly query: string;
  readonly title: string;
  readonly choices: ReadonlyArray<PaletteEntry>;
  readonly frecency: FrecencyState;
  readonly now: number;
};

export const buildChoiceList = ({
  query,
  title,
  choices,
  frecency,
  now,
}: ChoicesParams): ReadonlyArray<CommandSection> =>
  query.trim().length > 0
    ? [{ title: null, rows: rankCandidates({ items: choices, query, frecency, now }) }]
    : [{ title, rows: choices.map(plain) }];

export const flattenRows = (sections: ReadonlyArray<CommandSection>): ReadonlyArray<CommandRow> =>
  sections.flatMap((section) => section.rows);
