import { SectionHeader } from '@goodboy/ui';
import type { ArtifactBasedOn } from '../../../../store/slices/artifactDrafts/types';
import type { ArtifactCreationAdapter } from '../../artifactCreationAdapter';

type Props = Pick<ArtifactCreationAdapter, 'scopeCopy'> & {
  readonly basedOn: ArtifactBasedOn;
};

export const ArtifactBasedOnField = ({ basedOn, scopeCopy }: Props) => {
  const isRun = basedOn.kind === 'workflow-run';
  return (
    <section className="flex min-w-0 flex-col gap-2">
      <SectionHeader label="Based on" />
      <div className="flex min-w-0 flex-col gap-2">
        <span className="text-ui">{isRun ? 'This run' : 'This session'}</span>
        <span className="text-meta leading-relaxed text-muted-foreground">
          {isRun ? scopeCopy.run : scopeCopy.session}
        </span>
      </div>
    </section>
  );
};
