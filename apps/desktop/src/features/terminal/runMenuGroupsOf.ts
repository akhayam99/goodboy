import type { WatchedPort } from '@goodboy/core/monitoring';
import type { RunnableScript, SessionScriptGroup } from '../scripts/buildSessionScripts';
import { isService } from '../scripts/classifyScript';
import { describeLastRun, type LastRun } from '../scripts/describeLastRun';
import { scriptPinId } from '../scripts/scriptPinId';
import type { ScriptRunRecord } from '../scripts/scripts';
import { expectedPort } from './expectedPort';
import { formatDuration } from '../../shared/utils/time/formatDuration';
import type { TerminalRun } from '../../store/slices/terminal/state';

export type RunMenuRow = {
  readonly script: RunnableScript;
  readonly pinId: string;
  readonly isPinned: boolean;
  readonly isService: boolean;
  readonly lastRun: LastRun | null;
  readonly terminalId: string | null;
  readonly url: string | null;
  readonly port: number | null;
  readonly expectedPort: number | null;
};

export type RunMenuGroup = {
  readonly id: string;
  readonly label: string;
  readonly isCollapsedByDefault: boolean;
  readonly rows: ReadonlyArray<RunMenuRow>;
};

type Params = {
  readonly group: SessionScriptGroup | undefined;
  readonly pins: ReadonlyArray<string>;
  readonly runs: Readonly<Record<string, ScriptRunRecord>> | undefined;
  readonly terminalRuns: Readonly<Record<string, TerminalRun>>;
  readonly scanned: ReadonlyArray<WatchedPort> | undefined;
  readonly query: string;
  readonly now: number;
};

type RowParams = {
  readonly script: RunnableScript;
  readonly pins: ReadonlyArray<string>;
  readonly record: ScriptRunRecord | null;
  readonly terminalRuns: Readonly<Record<string, TerminalRun>>;
  readonly scanned: ReadonlyArray<WatchedPort> | undefined;
  readonly now: number;
};

type PortParams = {
  readonly url: string | null;
};

type TerminalRunParams = {
  readonly script: RunnableScript;
  readonly record: ScriptRunRecord | null;
  readonly terminalRuns: Readonly<Record<string, TerminalRun>>;
};

type MatchParams = {
  readonly script: RunnableScript;
  readonly query: string;
};

type LabelParams = {
  readonly script: RunnableScript;
};

type LiveParams = {
  readonly run: TerminalRun;
};

const SOURCE_LABEL = {
  saved: 'Saved commands',
  'package-json': 'package.json',
  make: 'Makefile',
  just: 'justfile',
  cargo: 'Cargo.toml',
  pyproject: 'pyproject.toml',
  pdm: 'PDM',
  poe: 'Poe',
  composer: 'composer.json',
} as const satisfies Record<RunnableScript['source'], string>;

export const PINNED_GROUP_ID = 'pinned';
export const OPEN_PACKAGE_GROUPS = 3;

const portOfUrl = ({ url }: PortParams): number | null => {
  if (url === null) {
    return null;
  }
  try {
    const parsed = new URL(url);
    const port = Number(parsed.port);
    if (port > 0) {
      return port;
    }
    return parsed.protocol === 'https:' ? 443 : 80;
  } catch {
    return null;
  }
};

const isLive = ({ run }: LiveParams): boolean =>
  run.phase === 'waiting' || run.phase === 'opened' || run.phase === 'quiet';

const terminalRunOf = ({
  script,
  record,
  terminalRuns,
}: TerminalRunParams): readonly [string, TerminalRun] | null =>
  Object.entries(terminalRuns).find(
    ([, run]) =>
      isLive({ run }) &&
      run.scriptName === script.name &&
      (record === null || (record.completedAt ?? 0) < run.startedAt),
  ) ?? null;

const isMatch = ({ script, query }: MatchParams): boolean => {
  const needle = query.trim().toLocaleLowerCase();
  return (
    needle === '' ||
    script.name.toLocaleLowerCase().includes(needle) ||
    script.invocation.toLocaleLowerCase().includes(needle)
  );
};

const groupLabelOf = ({ script }: LabelParams): string => {
  const label = SOURCE_LABEL[script.source];
  return script.relDir === '' ? label : `${label} · ${script.relDir}`;
};

const groupIdOf = ({ script }: LabelParams): string =>
  script.source === 'saved' ? 'saved' : `${script.source}:${script.relDir}`;

const runMenuRowOf = ({
  script,
  pins,
  record,
  terminalRuns,
  scanned,
  now,
}: RowParams): RunMenuRow => {
  const pinId = scriptPinId(script);
  const terminalRun = terminalRunOf({ script, record, terminalRuns });
  const url = terminalRun?.[1].url ?? null;
  return {
    script,
    pinId,
    isPinned: pins.includes(pinId),
    isService: isService({ script }),
    lastRun:
      terminalRun === null
        ? describeLastRun({ record, now })
        : {
            glyph: 'running',
            word: null,
            detail: formatDuration({ durationMs: now - terminalRun[1].startedAt }),
          },
    terminalId: terminalRun === null ? null : terminalRun[0],
    url,
    port: portOfUrl({ url }),
    expectedPort: expectedPort({ scanned, scriptName: script.name, relDir: script.relDir }),
  };
};

export const runMenuGroupsOf = ({
  group,
  pins,
  runs,
  terminalRuns,
  scanned,
  query,
  now,
}: Params): ReadonlyArray<RunMenuGroup> => {
  if (group === undefined) {
    return [];
  }
  const rows = group.available
    .filter((script) => isMatch({ script, query }))
    .map((script) =>
      runMenuRowOf({
        script,
        pins,
        record: runs?.[script.key] ?? null,
        terminalRuns,
        scanned,
        now,
      }),
    );
  const pinned = pins.flatMap((pinId) => rows.filter((row) => row.pinId === pinId));
  const groups: RunMenuGroup[] =
    pinned.length === 0
      ? []
      : [{ id: PINNED_GROUP_ID, label: 'Pinned', isCollapsedByDefault: false, rows: pinned }];
  for (const row of rows) {
    if (row.isPinned) {
      continue;
    }
    const id = groupIdOf({ script: row.script });
    const index = groups.findIndex((candidate) => candidate.id === id);
    const current = groups[index];
    if (current === undefined) {
      groups.push({
        id,
        label: groupLabelOf({ script: row.script }),
        isCollapsedByDefault: false,
        rows: [row],
      });
      continue;
    }
    groups[index] = { ...current, rows: [...current.rows, row] };
  }
  const isFiltering = query.trim() !== '';
  return groups.map((candidate, index) => ({
    ...candidate,
    isCollapsedByDefault:
      !isFiltering &&
      candidate.id !== PINNED_GROUP_ID &&
      index - (pinned.length === 0 ? 0 : 1) >= OPEN_PACKAGE_GROUPS,
  }));
};
