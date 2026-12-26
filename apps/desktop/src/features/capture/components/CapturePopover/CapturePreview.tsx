import type { ReactNode } from 'react';
import { Calendar, Clock, Hash } from '@goodboy/ui/icons';
import { Chip, ICON_SIZE } from '@goodboy/ui';
import type { CaptureDraft } from '../../captureDraftOf';
import type { ResolvedLinks } from '../../captureLinksOf';
import { captureWhenOf } from '../../captureWhenOf';
import { CaptureDueNotes } from '../CaptureDueNotes';

type Props = {
  readonly text: string;
  readonly draft: CaptureDraft;
  readonly links: ResolvedLinks;
  readonly now: number;
  readonly onUnlinkCall: () => void;
};

type SavesParams = {
  readonly text: string;
  readonly draft: CaptureDraft;
};

type ChipSpec = {
  readonly key: string;
  readonly icon: ReactNode;
  readonly label: string;
  readonly title?: string;
  readonly removeLabel?: string;
  readonly onRemove?: () => void;
};

const canShowSaves = ({ text, draft }: SavesParams): boolean => {
  const typed = text.trim().replace(/\s+/g, ' ');
  return draft.text !== '' && draft.text !== typed;
};

export const CapturePreview = ({ text, draft, links, now, onUnlinkCall }: Props) => {
  const chips: ReadonlyArray<ChipSpec> = [
    ...(draft.dueAt === null
      ? []
      : [
          {
            key: 'when',
            icon: <Clock size={ICON_SIZE.control} aria-hidden />,
            label: captureWhenOf({ at: draft.dueAt, now }),
          },
        ]),
    ...(links.repo === null
      ? []
      : [
          {
            key: 'repo',
            icon: <Hash size={ICON_SIZE.control} aria-hidden />,
            label: links.repo.name,
          },
        ]),
    ...(links.meeting === null
      ? []
      : [
          {
            key: 'meeting',
            icon: <Calendar size={ICON_SIZE.control} aria-hidden />,
            label: links.meeting.title,
            ...(links.isCallLink
              ? {
                  title: 'The call you are in',
                  removeLabel: `Don't link to ${links.meeting.title}`,
                  onRemove: onUnlinkCall,
                }
              : {}),
          },
        ]),
  ];
  const canSave = canShowSaves({ text, draft });
  const isReminder = draft.kind === 'reminder';
  if (text.trim() === '' || (chips.length === 0 && !canSave && !isReminder)) {
    return null;
  }
  return (
    <div data-capture-preview="" className="flex flex-col gap-tight px-default">
      {chips.length === 0 ? null : (
        <div className="flex flex-wrap items-center gap-tight">
          {chips.map((chip) => (
            <Chip
              key={chip.key}
              tone="neutral"
              kind="reference"
              bordered={false}
              emphasis="subtle"
              icon={chip.icon}
              label={chip.label}
              title={chip.title}
              removeLabel={chip.removeLabel}
              onRemove={chip.onRemove}
            />
          ))}
        </div>
      )}
      {canSave ? (
        <p className="flex flex-wrap gap-1 text-meta text-muted-foreground">
          <span>Saves</span>
          <span className="text-foreground">{draft.text}</span>
          {draft.struck.map((word) => (
            <span key={word} className="text-faint-foreground line-through">
              {word}
            </span>
          ))}
        </p>
      ) : null}
      {isReminder ? (
        <p className="text-meta text-faint-foreground">Fires only while the app is open.</p>
      ) : null}
      <CaptureDueNotes
        dueAt={draft.dueAt}
        clockAmbiguity={draft.clockAmbiguity}
        isDueMoved={draft.isDueMoved}
      />
    </div>
  );
};
