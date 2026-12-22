import { ICON_SIZE } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { OverviewCard } from './OverviewCard';
import { OverviewRow } from './OverviewRow';
import type { WorkerRow } from './workersOf';

type Props = {
  readonly rows: ReadonlyArray<WorkerRow>;
  readonly onOpen: () => void;
  readonly onOpenLead: () => void;
};

const ICON_OF = {
  you: CONCEPT_ICONS.profile,
  lead: CONCEPT_ICONS.orchestrator,
} as const satisfies Record<WorkerRow['kind'], unknown>;

export const WorkersCard = ({ rows, onOpen, onOpenLead }: Props) => (
  <OverviewCard
    title="Who works here"
    icon={CONCEPT_ICONS.profile}
    actionLabel="Open About you"
    onAction={onOpen}
  >
    <ul className="flex flex-col gap-tight">
      {rows.map((row) => {
        const Icon = ICON_OF[row.kind];
        return (
          <OverviewRow
            key={row.kind}
            label={`Open ${row.title}`}
            name={row.title}
            openLabel={row.kind === 'lead' ? 'Open workflows' : 'Open profile'}
            onOpen={row.kind === 'lead' ? onOpenLead : onOpen}
          >
            <Icon size={ICON_SIZE.control} aria-hidden className="shrink-0" />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-body text-foreground">{row.title}</span>
              {row.detail === '' ? null : (
                <span className="truncate text-meta text-muted-foreground">{row.detail}</span>
              )}
            </span>
          </OverviewRow>
        );
      })}
    </ul>
  </OverviewCard>
);
