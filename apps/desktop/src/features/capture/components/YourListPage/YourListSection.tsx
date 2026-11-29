import { SectionLabel } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import type { YourListSection as SectionModel } from '../../yourListSectionsOf';
import { YourListRow } from './YourListRow';

type Props = {
  readonly section: SectionModel;
  readonly now: number;
  readonly currentWorkspaceId: WorkspaceId;
  readonly workspaceNames: ReadonlyMap<WorkspaceId, string> | null;
};

export const YourListSection = ({ section, now, currentWorkspaceId, workspaceNames }: Props) => (
  <section
    aria-label={section.label}
    data-your-list-section={section.id}
    className="flex flex-col gap-1"
  >
    <SectionLabel label={section.label} count={section.entries.length} headingLevel={2} />
    <ul className="flex flex-col gap-0.5">
      {section.entries.map((entry) => (
        <YourListRow
          key={entry.id}
          entry={entry}
          now={now}
          workspaceName={workspaceNames?.get(entry.workspaceId) ?? null}
          isCurrentWorkspace={entry.workspaceId === currentWorkspaceId}
        />
      ))}
    </ul>
  </section>
);
