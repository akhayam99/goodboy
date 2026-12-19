// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { HELP_TABS } from '../../app/components/HelpStudio/helpTabs';
import { STUDIO_META } from '../../app/components/StudioFrame/studioMeta';
import { BRANCH_TAB_REGISTRY, branchTabsOf } from '../../features/branch/branchTabs';
import { RAIL_TOOLS } from '../../features/session/components/SessionTools/sessionTools';
import { DESTINATIONS } from '../navigation/destinations';
import { WORKSPACE_PAGE_NAME } from '../navigation/workspacePageName';
import { NAMES, formerNamesOf } from './names';

type NamesNode = string | { readonly [key: string]: NamesNode };

type ValuesParams = {
  readonly node: NamesNode;
};

type StrayParams = {
  readonly labels: ReadonlyArray<string>;
};

const valuesIn = ({ node }: ValuesParams): ReadonlyArray<string> =>
  typeof node === 'string'
    ? [node]
    : Object.values(node).flatMap((child) => valuesIn({ node: child }));

const NAME_VALUES: ReadonlySet<string> = new Set([
  ...valuesIn({ node: NAMES }),
  WORKSPACE_PAGE_NAME,
]);

const strayOf = ({ labels }: StrayParams): ReadonlyArray<string> =>
  labels.filter((label) => !NAME_VALUES.has(label));

describe('every door, tool and tab label comes from NAMES', () => {
  it('reads each destination label from NAMES', () => {
    expect(strayOf({ labels: DESTINATIONS.map((entry) => entry.label) })).toEqual([]);
  });

  it('reads each session tool label from NAMES', () => {
    expect(strayOf({ labels: RAIL_TOOLS.map((entry) => entry.label) })).toEqual([]);
  });

  it('reads each branch tab label from NAMES', () => {
    expect(
      strayOf({ labels: Object.values(BRANCH_TAB_REGISTRY).map((entry) => entry.label) }),
    ).toEqual([]);
  });

  it('reads each Help tab label from NAMES', () => {
    expect(strayOf({ labels: HELP_TABS.map((entry) => entry.label) })).toEqual([]);
  });

  it('reads each studio title from NAMES', () => {
    expect(strayOf({ labels: Object.values(STUDIO_META).map((entry) => entry.title) })).toEqual([]);
  });
});

describe('one name per concept', () => {
  it('calls the connected accounts Accounts, in the door, the studio and the Go menu id', () => {
    const door = DESTINATIONS.find((entry) => entry.id === 'connections');

    expect(NAMES.accounts).toBe('Accounts');
    expect(door?.label).toBe(NAMES.accounts);
    expect(STUDIO_META.connections.title).toBe(NAMES.accounts);
  });

  it('calls what runs on this Mac Monitoring, in the place and the tool', () => {
    const place = DESTINATIONS.find((entry) => entry.id === 'monitoring');
    const tool = RAIL_TOOLS.find((entry) => entry.pane === 'monitoring');

    expect(NAMES.monitoring).toBe('Monitoring');
    expect(place?.label).toBe(NAMES.monitoring);
    expect(tool?.label).toBe(NAMES.monitoring);
  });

  it('calls the Guide and What is new studios Help', () => {
    expect(STUDIO_META.guide.title).toBe(NAMES.help);
  });

  it('keeps the old names for the palette and nowhere else', () => {
    expect(formerNamesOf(NAMES.accounts)).toContain('Connections');
    expect(formerNamesOf(NAMES.monitoring)).toEqual(expect.arrayContaining(['Ports', 'Monitor']));
    expect(formerNamesOf(NAMES.review)).toContain('Comments');
    expect(NAME_VALUES.has('Connections')).toBe(false);
    expect(NAME_VALUES.has('Ports')).toBe(false);
    expect(NAME_VALUES.has('Monitor')).toBe(false);
    expect(NAME_VALUES.has('Comments')).toBe(false);
  });

  it('draws no short rail word on any destination', () => {
    expect(DESTINATIONS.every((entry) => !('railWord' in entry))).toBe(true);
  });

  it('orders the branch tabs Conversation, Changes, Review, Checks, Commits, Runs', () => {
    const tabs = branchTabsOf({ state: 'open', hasComments: true });

    expect(tabs.map((entry) => entry.label)).toEqual([
      NAMES.conversation,
      NAMES.changes,
      NAMES.review,
      NAMES.checks,
      NAMES.commits,
      NAMES.runs,
    ]);
  });
});
