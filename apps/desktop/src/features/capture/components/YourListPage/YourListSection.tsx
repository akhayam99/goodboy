import { SectionLabel } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import type { YourListSection as SectionModel } from '../../yourListSectionsOf';
import { YourListRow } from './YourListRow';

type Props = {
  readonly section: SectionModel;
  readonly now: number;
  readonly workspaceNames: ReadonlyMap<WorkspaceId, string> | null;
};

export const YourListSection = ({ section, now, workspaceNames }: Props) => (
  <section
    aria-label={section.label}
    data-your-list-section={section.id}
    className="flex flex-col gap-tight"
  >
    <SectionLabel label={section.label} count={section.entries.length} headingLevel={2} />
    <ul className="flex flex-col gap-tight">
      {section.entries.map((entry) => (
        <YourListRow
          key={entry.id}
          entry={entry}
          now={now}
          workspaceName={workspaceNames?.get(entry.workspaceId) ?? null}
        />
      ))}
    </ul>
  </section>
);
