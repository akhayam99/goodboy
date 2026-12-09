import { SHORTCUTS, shortcutRangeGlyphs } from '../../../../shared/keyboard/registry';
import { SHORTCUT_FAMILY_LABEL } from '../../../../shared/keyboard/shortcutFamilyLabel';
import { SHORTCUT_SCOPE_LABEL } from '../../../../shared/keyboard/shortcutScopeLabel';
import { SHORTCUT_GROUP_LABEL } from './shortcutGroupLabel';
import { isShortcutQueryMatch } from './shortcutQuery';
import type {
  ShortcutEntry,
  ShortcutFamily,
  ShortcutGroup,
  ShortcutId,
} from '../../../../shared/keyboard/registry';

export type ShortcutRow = {
  readonly key: string;
  readonly label: string;
  readonly first: ShortcutId;
  readonly last: ShortcutId;
  readonly where: string | null;
};

export const SHORTCUT_COLUMNS: ReadonlyArray<ReadonlyArray<ShortcutGroup>> = [
  ['general', 'workspaces', 'navigate', 'session'],
  ['views', 'lists', 'selection', 'review', 'diff', 'window'],
];

const SHORTCUT_IDS = Object.keys(SHORTCUTS) as ReadonlyArray<ShortcutId>;

type FamilyParams = {
  readonly id: ShortcutId;
};

type RowsParams = {
  readonly group: ShortcutGroup;
};

const familyOf = ({ id }: FamilyParams): ShortcutFamily | undefined => {
  const entry: ShortcutEntry = SHORTCUTS[id];
  return entry.family;
};

const whereOf = ({ id }: FamilyParams): string | null => {
  const entry: ShortcutEntry = SHORTCUTS[id];
  return entry.scope === undefined ? null : SHORTCUT_SCOPE_LABEL[entry.scope];
};

export const groupWhere = ({ group }: RowsParams): string | null => {
  const places = new Set(
    SHORTCUT_IDS.filter((id) => SHORTCUTS[id].group === group).map((id) => whereOf({ id })),
  );
  const [only] = [...places];
  return places.size === 1 ? (only ?? null) : null;
};

type MatchingParams = {
  readonly group: ShortcutGroup;
  readonly query: string;
};

export const shortcutRowsMatching = ({
  group,
  query,
}: MatchingParams): ReadonlyArray<ShortcutRow> => {
  const rows = shortcutRows({ group });
  if (query.trim() === '') {
    return rows;
  }
  return rows.filter((row) =>
    isShortcutQueryMatch({
      haystack: [
        row.label,
        row.where ?? groupWhere({ group }) ?? '',
        SHORTCUT_GROUP_LABEL[group],
        shortcutRangeGlyphs({ first: row.first, last: row.last }),
      ].join(' '),
      query,
    }),
  );
};

export const shortcutRows = ({ group }: RowsParams): ReadonlyArray<ShortcutRow> => {
  const ids = SHORTCUT_IDS.filter((id) => SHORTCUTS[id].group === group);
  return ids.flatMap((id, index): ReadonlyArray<ShortcutRow> => {
    const family = familyOf({ id });
    if (family == null) {
      return [
        {
          key: id,
          label: SHORTCUTS[id].label,
          first: id,
          last: id,
          where: whereOf({ id }),
        },
      ];
    }
    const previous = ids[index - 1];
    if (previous != null && familyOf({ id: previous }) === family) {
      return [];
    }
    const members = ids.filter((member) => familyOf({ id: member }) === family);
    return [
      {
        key: family,
        label: SHORTCUT_FAMILY_LABEL[family],
        first: id,
        last: members.at(-1) ?? id,
        where: null,
      },
    ];
  });
};
