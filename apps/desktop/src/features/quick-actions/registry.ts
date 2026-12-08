import type { RunnableScript, SessionScriptGroup } from '../scripts/buildSessionScripts';
import type { QuickActionItem } from './types';

export type ScriptPick = {
  readonly script: RunnableScript;
  readonly group: SessionScriptGroup;
};

type ScriptActionsParams = {
  readonly groups: ReadonlyArray<SessionScriptGroup>;
  readonly runningKeys: ReadonlySet<string>;
  readonly onPick: (pick: ScriptPick) => void;
};

type MountLabelParams = {
  readonly group: SessionScriptGroup;
  readonly groups: ReadonlyArray<SessionScriptGroup>;
};

const mountLabel = ({ group, groups }: MountLabelParams): string =>
  groups.filter((candidate) => candidate.projectId === group.projectId).length > 1
    ? `${group.projectName} · ${group.branch}`
    : group.projectName;

const packageDescriptor = ({ script }: { readonly script: RunnableScript }): string => {
  if (script.source === 'saved') {
    return 'Saved';
  }
  return script.relDir === '' ? 'root' : script.packageName;
};

const shortPackageLabel = ({ script }: { readonly script: RunnableScript }): string => {
  if (script.source === 'saved') {
    return 'Saved';
  }
  if (script.relDir === '') {
    return 'root';
  }
  const segments = script.packageName.split('/');
  return segments[segments.length - 1] ?? script.packageName;
};

export const buildScriptActions = ({
  groups,
  runningKeys,
  onPick,
}: ScriptActionsParams): ReadonlyArray<QuickActionItem> => {
  const showsMount = groups.length > 1;
  return groups.flatMap((group) => {
    if (!group.isReady) {
      return [];
    }
    const mount = mountLabel({ group, groups });
    return group.scripts.map((script) => ({
      id: `script:${group.mountId}:${script.key}`,
      label: script.name,
      sublabel: showsMount
        ? `${mount} · ${packageDescriptor({ script })} · ${script.body}`
        : `${packageDescriptor({ script })} · ${script.body}`,
      trailing: {
        label: runningKeys.has(script.key) ? 'Running' : shortPackageLabel({ script }),
      },
      group: 'script',
      perform: () => onPick({ script, group }),
    }));
  });
};
