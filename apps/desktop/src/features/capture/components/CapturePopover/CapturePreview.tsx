import { Calendar, Clock, Hash } from '@goodboy/ui/icons';
import { ICON_SIZE } from '@goodboy/ui';
import { formatClock } from '../../../../shared/utils/time/formatClock';
import type { CaptureDraft } from '../../captureDraftOf';
import { captureKindWordOf } from '../../captureKindWordOf';
import type { ResolvedLinks } from '../../captureLinksOf';
import { captureWhenOf } from '../../captureWhenOf';

type Props = {
  readonly draft: CaptureDraft;
  readonly links: ResolvedLinks;
  readonly now: number;
};

const CHIP =
  'inline-flex h-5 items-center gap-1 rounded-sm bg-subtle px-1 text-meta text-foreground tabular-nums';

export const CapturePreview = ({ draft, links, now }: Props) => {
  const { clockAmbiguity } = draft;
  return (
    <div data-capture-preview="" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1">
        <span className={CHIP}>{captureKindWordOf({ kind: draft.kind })}</span>
        {draft.dueAt === null ? null : (
          <span className={CHIP}>
            <Clock size={ICON_SIZE.row} aria-hidden />
            {captureWhenOf({ at: draft.dueAt, now })}
          </span>
        )}
        {links.meeting === null ? null : (
          <span className={CHIP}>
            <Calendar size={ICON_SIZE.row} aria-hidden />
            {links.meeting.title}
          </span>
        )}
        {links.repo === null ? null : (
          <span className={CHIP}>
            <Hash size={ICON_SIZE.row} aria-hidden />
            {links.repo.name}
          </span>
        )}
      </div>
      <p className="flex flex-wrap gap-1 text-meta text-muted-foreground">
        <span>Saves</span>
        <span className="text-foreground">{draft.text === '' ? 'nothing yet' : draft.text}</span>
        {draft.struck.map((word) => (
          <span key={word} className="text-faint-foreground line-through">
            {word}
          </span>
        ))}
      </p>
      {links.isCallLink && links.meeting !== null ? (
        <p className="text-meta text-muted-foreground">{`Linked to ${links.meeting.title}, the call you are in.`}</p>
      ) : null}
      {draft.kind === 'reminder' ? (
        <p className="text-meta text-faint-foreground">Fires only while the app is open.</p>
      ) : null}
      {clockAmbiguity === null || draft.dueAt === null ? null : (
        <p className="text-meta text-warning">
          {`${formatClock({ at: clockAmbiguity.morningAt })} or ${formatClock({ at: clockAmbiguity.eveningAt })}? Saved as ${formatClock({ at: draft.dueAt })}.`}
        </p>
      )}
      {draft.isDueMoved ? (
        <p className="text-meta text-warning">That time has passed, so it moved to the next day.</p>
      ) : null}
    </div>
  );
};
