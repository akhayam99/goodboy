import { SectionHeader } from '@goodboy/ui';

type Props = {
  readonly scopeLine: string;
};

export const ArtifactBasedOnField = ({ scopeLine }: Props) => (
  <section className="flex min-w-0 flex-col gap-2">
    <SectionHeader label="Based on" />
    <div className="flex min-w-0 flex-col gap-2">
      <span className="text-ui">This session</span>
      <span className="text-meta leading-relaxed text-muted-foreground">{scopeLine}</span>
    </div>
  </section>
);
