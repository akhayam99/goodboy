import { SectionHeader } from '@goodboy/ui';

type Props = {
  readonly isRun: boolean;
  readonly scopeLine: string;
};

export const ArtifactBasedOnField = ({ isRun, scopeLine }: Props) => (
  <section className="flex min-w-0 flex-col gap-2">
    <SectionHeader label="Based on" />
    <div className="flex min-w-0 flex-col gap-2">
      <span className="text-ui">{isRun ? 'This run' : 'This session'}</span>
      <span className="text-meta leading-relaxed text-muted-foreground">{scopeLine}</span>
    </div>
  </section>
);
