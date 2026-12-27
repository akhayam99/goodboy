import { brandId, type ArtifactId, type SessionId } from '@goodboy/types';
import type { MenuEntry } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import type { AutoTreeView } from '../../../../store/slices/auto-view/state';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { NAMES } from '../../../../shared/utils/names';
import { dockPlanOf } from '../../../auto/dockPlanOf';
import { branchTabPlaceOf } from '../../../branch/branchTabPlaceOf';

type Params = {
  readonly sessionId: SessionId;
  readonly view: AutoTreeView | null;
};

export const leadPlaceEntriesOf = ({ sessionId, view }: Params): ReadonlyArray<MenuEntry> => {
  const mount = useAppStore.getState().sessionProjectMounts[sessionId]?.[0];
  const plan = view === null ? null : dockPlanOf({ view });
  return [
    ...(plan === null
      ? []
      : [
          {
            kind: 'item',
            key: 'open-plan',
            label: 'Open plan',
            icon: CONCEPT_ICONS.plan,
            onSelect: () =>
              useAppStore.getState().openDrawer({
                kind: 'artifact-document',
                sessionId,
                payload: {
                  artifactId: brandId<ArtifactId>({ value: plan.row.artifact.artifactId }),
                  revision: null,
                },
              }),
          } satisfies MenuEntry,
        ]),
    ...(view === null || mount === undefined
      ? []
      : [
          {
            kind: 'item',
            key: 'starts-in',
            label: NAMES.startsIn,
            description: `${mount.mountName} / ${mount.branch}`,
            icon: CONCEPT_ICONS.branch,
            onSelect: () =>
              useAppStore.getState().navigate({
                to: branchTabPlaceOf({ sessionId, mountId: mount.mountId, tab: 'files' }),
              }),
          } satisfies MenuEntry,
        ]),
    {
      kind: 'item',
      key: 'notes',
      label: NAMES.notes,
      icon: CONCEPT_ICONS.sessionSummary,
      onSelect: () =>
        useAppStore.getState().openDrawer({ kind: 'lead-notes', sessionId, payload: null }),
    },
  ];
};
