import type { SessionId } from '@goodboy/types';
import type { PickerCluster } from './terminalPickerClusters';

export type TerminalTarget =
  | {
      readonly key: string;
      readonly label: string;
      readonly kind: 'workspace';
      readonly group?: string;
      readonly path: string;
    }
  | {
      readonly key: string;
      readonly label: string;
      readonly kind: 'session';
      readonly sessionId: SessionId;
      readonly group?: string;
      readonly path: string;
    };

type TargetsParams = {
  readonly folder: string | null;
  readonly sessionId: SessionId | null;
  readonly clusters: ReadonlyArray<PickerCluster>;
};

type MainCheckout = {
  readonly sessionId: SessionId;
  readonly projectName: string;
  readonly path: string;
};

const WORKSPACE_FOLDER_LABEL = 'Workspace folder';
const MAIN_CHECKOUT_LABEL = 'Main checkout';
const FOLDERS_GROUP = 'Folders';

export const terminalTargets = ({
  folder,
  sessionId,
  clusters,
}: TargetsParams): ReadonlyArray<TerminalTarget> => {
  const targets: TerminalTarget[] = [];
  if (sessionId !== null) {
    const sessionClusters = clusters.filter((cluster) => cluster.sessionId !== null);
    const ordered = [
      ...sessionClusters.filter((cluster) => cluster.sessionId === sessionId),
      ...sessionClusters.filter((cluster) => cluster.sessionId !== sessionId),
    ];
    const attachedPaths = new Set(
      ordered.flatMap((cluster) => cluster.rows.map((row) => row.path)),
    );
    const mains = new Map<string, MainCheckout>();
    for (const cluster of ordered) {
      for (const row of cluster.rows) {
        targets.push(row.target);
        if (
          cluster.sessionId !== null &&
          row.repoRoot !== null &&
          !attachedPaths.has(row.repoRoot) &&
          !mains.has(row.repoRoot)
        ) {
          mains.set(row.repoRoot, {
            sessionId: cluster.sessionId,
            projectName: row.projectName,
            path: row.repoRoot,
          });
        }
      }
    }
    for (const main of mains.values()) {
      targets.push({
        key: `main:${main.path}`,
        label:
          mains.size === 1 ? MAIN_CHECKOUT_LABEL : `${main.projectName} · ${MAIN_CHECKOUT_LABEL}`,
        kind: 'session',
        sessionId: main.sessionId,
        group: FOLDERS_GROUP,
        path: main.path,
      });
    }
  }
  if (folder !== null) {
    targets.push({
      key: 'workspace',
      label: WORKSPACE_FOLDER_LABEL,
      kind: 'workspace',
      group: FOLDERS_GROUP,
      path: folder,
    });
  }
  return targets;
};
