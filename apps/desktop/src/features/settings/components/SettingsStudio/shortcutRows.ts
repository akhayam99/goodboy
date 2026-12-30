import {
  SHORTCUT_IDS as ALL_IDS,
  SHORTCUTS,
  shortcutGlyphs,
  shortcutRangeGlyphs,
} from '../../../../shared/keyboard/registry';
import { SHORTCUT_FAMILY_LABEL } from '../../../../shared/keyboard/shortcutFamilyLabel';
import { shortcutDomainOf } from './shortcutDomainOf';
import { SHORTCUT_DOMAINS } from './shortcutDomains';
import { isShortcutQueryMatch } from './shortcutQuery';
import type {
  ShortcutEntry,
  ShortcutFamily,
  ShortcutGroup,
  ShortcutId,
} from '../../../../shared/keyboard/registry';
import type { ShortcutDomain } from './shortcutDomains';
import { isOffered } from '../../../../shared/platform/isOffered';

export type ShortcutRow = {
  readonly key: string;
  readonly label: string;
  readonly first: ShortcutId;
  readonly last: ShortcutId;
  readonly also: ReadonlyArray<string>;
};

export const SHORTCUT_COLUMNS: ReadonlyArray<ReadonlyArray<ShortcutDomain>> = [
  ['everywhere', 'lists'],
  ['pages', 'sessions'],
  ['terminal', 'review', 'windows'],
];

const FOLDED_FAMILIES: ReadonlyArray<ShortcutFamily> = ['workspace-digit', 'terminal-tab-digit'];

type IdParams = {
  readonly id: ShortcutId;
};

type IdsParams = {
  readonly ids: ReadonlyArray<ShortcutId>;
};

type DomainParams = {
  readonly domain: ShortcutDomain;
};

type GroupParams = {
  readonly group: ShortcutGroup;
};

type MatchingParams = DomainParams & {
  readonly query: string;
};

type AlsoParams = IdParams & {
  readonly ignored: ReadonlyArray<ShortcutId>;
};

const rowEntryOf = ({ id }: IdParams): ShortcutEntry => SHORTCUTS[id];

const SHORTCUT_IDS = ALL_IDS.filter((id) => {
  const { needs } = rowEntryOf({ id });
  return needs === undefined || isOffered({ thing: needs });
});

const familyOf = ({ id }: IdParams): ShortcutFamily | undefined => rowEntryOf({ id }).family;

const alsoOf = ({ id, ignored }: AlsoParams): ReadonlyArray<string> =>
  SHORTCUT_IDS.filter(
    (other) =>
      !ignored.includes(other) &&
      rowEntryOf({ id: other }).plane === rowEntryOf({ id }).plane &&
      rowEntryOf({ id: other }).scope === rowEntryOf({ id }).scope &&
      shortcutGlyphs(other) === shortcutGlyphs(id),
  ).map((other) => SHORTCUTS[other].label);

const shortcutRowsOfIds = ({ ids }: IdsParams): ReadonlyArray<ShortcutRow> =>
  ids.flatMap((id, index): ReadonlyArray<ShortcutRow> => {
    const family = familyOf({ id });
    if (family === undefined || !FOLDED_FAMILIES.includes(family)) {
      return [
        {
          key: id,
          label: SHORTCUTS[id].label,
          first: id,
          last: id,
          also: alsoOf({ id, ignored: [id] }),
        },
      ];
    }
    const previous = ids[index - 1];
    if (previous !== undefined && familyOf({ id: previous }) === family) {
      return [];
    }
    const members = ids.filter((member) => familyOf({ id: member }) === family);
    return [
      {
        key: family,
        label: SHORTCUT_FAMILY_LABEL[family],
        first: id,
        last: members.at(-1) ?? id,
        also: alsoOf({ id, ignored: members }),
      },
    ];
  });

export const shortcutRows = ({ group }: GroupParams): ReadonlyArray<ShortcutRow> =>
  shortcutRowsOfIds({ ids: SHORTCUT_IDS.filter((id) => SHORTCUTS[id].group === group) });

export const shortcutDomainRows = ({ domain }: DomainParams): ReadonlyArray<ShortcutRow> =>
  shortcutRowsOfIds({ ids: SHORTCUT_IDS.filter((id) => shortcutDomainOf({ id }) === domain) });

export const shortcutRowsMatching = ({
  domain,
  query,
}: MatchingParams): ReadonlyArray<ShortcutRow> => {
  const rows = shortcutDomainRows({ domain });
  if (query.trim() === '') {
    return rows;
  }
  const domainLabel = SHORTCUT_DOMAINS.find((entry) => entry.domain === domain)?.label ?? '';
  return rows.filter((row) =>
    isShortcutQueryMatch({
      haystack: [
        row.label,
        domainLabel,
        shortcutRangeGlyphs({ first: row.first, last: row.last }),
      ].join(' '),
      query,
    }),
  );
};
