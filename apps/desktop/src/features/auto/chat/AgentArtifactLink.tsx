import { Button } from '@goodboy/ui';
import type { ArtifactLinkModel } from './artifactLinksOf';
import { shortPathsOf } from './shortPathsOf';

type Props = {
  readonly link: ArtifactLinkModel;
  readonly onOpen: (artifactId: string) => void;
};

export const AgentArtifactLink = ({ link, onOpen }: Props) => {
  const { artifactId, kindLabel, title, revision, replacedBy } = link;
  const version = revision !== null && revision > 1 ? ` v${revision}` : '';
  const about = `${kindLabel.toLowerCase()} ${shortPathsOf({ text: title })}`;
  return (
    <Button
      variant="fact"
      size="xs"
      isFlush
      data-artifact-row={artifactId}
      className="shrink-0"
      title={
        replacedBy === null
          ? shortPathsOf({ text: title })
          : `Replaced by v${replacedBy.version}, opens the latest`
      }
      aria-label={
        replacedBy === null
          ? `Open ${about}`
          : `Open the latest ${kindLabel.toLowerCase()}, v${replacedBy.version}`
      }
      onClick={() => onOpen(replacedBy?.artifactId ?? artifactId)}
    >
      {`${kindLabel}${version}`}
    </Button>
  );
};
