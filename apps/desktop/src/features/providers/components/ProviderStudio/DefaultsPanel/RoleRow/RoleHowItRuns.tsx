import { Eye } from '@goodboy/ui/icons';
import { Eyebrow, ICON_SIZE, Chip } from '@goodboy/ui';
import type { RoleRunFacts } from './roleRunFacts';

type Props = {
  readonly label: string;
  readonly facts: RoleRunFacts;
};

const TERM = 'text-meta text-faint-foreground';
const VALUE = 'flex min-w-0 flex-col gap-0.5 text-meta text-foreground';
const NOTE = 'text-meta text-muted-foreground';

export const RoleHowItRuns = ({ label, facts }: Props) => (
  <section
    aria-label={`How ${label} runs`}
    className="flex flex-col gap-tight rounded-md border border-border bg-background p-default"
  >
    <header className="flex items-center justify-between gap-tight">
      <Eyebrow label={`How ${label} runs`} icon={<Eye size={ICON_SIZE.row} aria-hidden />} />
      <Chip kind="state" tone="neutral" label="Read only" />
    </header>
    <dl className="grid grid-cols-[96px_minmax(0,1fr)] gap-x-default gap-y-tight">
      <dt className={TERM}>What it does</dt>
      <dd className={VALUE}>{facts.does}</dd>
      <dt className={TERM}>Auto picks</dt>
      <dd className={VALUE}>
        <span className="w-fit rounded-sm bg-subtle px-2">{facts.auto.label}</span>
        <span className={NOTE}>{facts.autoReason}</span>
      </dd>
      {facts.bySize === null ? null : (
        <>
          <dt className={TERM}>By step size</dt>
          <dd className={VALUE}>{facts.bySize}</dd>
        </>
      )}
      <dt className={TERM}>Splits</dt>
      <dd className={VALUE}>
        <span>{facts.split.headline}</span>
        <span className={NOTE}>{facts.split.note}</span>
      </dd>
      <dt className={TERM}>Can launch</dt>
      <dd className={VALUE}>{facts.launch}</dd>
    </dl>
  </section>
);
