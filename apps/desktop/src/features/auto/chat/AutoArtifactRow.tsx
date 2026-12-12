import { Button, Chip, ICON_SIZE, TruncatedText } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import type { ArtifactLinkModel } from './artifactLinksOf';
import { shortPathsOf } from './shortPathsOf';

type Props = {
  readonly link: ArtifactLinkModel;
  readonly isLeadHidden?: boolean;
  readonly onOpen: (artifactId: string) => void;
};

export const AutoArtifactRow = ({ link, isLeadHidden = false, onOpen }: Props) => (
  <div data-artifact-row={link.artifactId} className="flex min-w-0 flex-col gap-0.5">
    <span className="flex min-w-0 items-center gap-tight text-meta">
      <Chip
        as="button"
        kind="reference"
        tone="neutral"
        bordered={false}
        emphasis="subtle"
        icon={<CONCEPT_ICONS.artifacts size={ICON_SIZE.row} aria-hidden />}
        label={
          <span className="min-w-0 truncate">{`${link.kindLabel} · ${shortPathsOf({ text: link.title })}`}</span>
        }
        ariaLabel={`Open ${link.kindLabel.toLowerCase()} ${link.title}`}
        testId="artifact-row-chip"
        className="min-w-0 max-w-full"
        onClick={() => onOpen(link.artifactId)}
      />
      {link.revision !== null && link.revision > 1 ? (
        <span className="shrink-0 text-muted-foreground">v{link.revision}</span>
      ) : null}
      {link.replacedBy === null && link.approval?.state === 'approved' ? (
        <span className="shrink-0 text-success">{link.approval.word}</span>
      ) : null}
      {link.replacedBy === null ? null : (
        <Button
          variant="quiet"
          size="xs"
          aria-label={`Open the latest ${link.kindLabel.toLowerCase()}, v${link.replacedBy.version}`}
          onClick={() => onOpen(link.replacedBy?.artifactId ?? link.artifactId)}
        >
          {`Replaced by v${link.replacedBy.version}. Open it`}
        </Button>
      )}
    </span>
    {link.lead === null || isLeadHidden ? null : (
      <TruncatedText as="p" className="min-w-0 text-meta text-faint-foreground" tooltip={link.lead}>
        {shortPathsOf({ text: link.lead })}
      </TruncatedText>
    )}
  </div>
);
