import { Chip, ICON_SIZE } from '@goodboy/ui';
import { Calendar, Hash } from '@goodboy/ui/icons';
import type { ResolvedLinks } from '../../captureLinksOf';

type Props = {
  readonly links: ResolvedLinks;
  readonly onUnlinkCall: () => void;
};

export const NoteLinks = ({ links, onUnlinkCall }: Props) => {
  const { meeting, repo, isCallLink } = links;
  if (meeting === null && repo === null) {
    return null;
  }
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-tight pl-section">
      {repo === null ? null : (
        <Chip
          tone="neutral"
          kind="reference"
          bordered={false}
          emphasis="subtle"
          icon={<Hash size={ICON_SIZE.control} aria-hidden />}
          label={repo.name}
        />
      )}
      {meeting === null ? null : (
        <Chip
          tone="neutral"
          kind="reference"
          bordered={false}
          emphasis="subtle"
          icon={<Calendar size={ICON_SIZE.control} aria-hidden />}
          label={meeting.title}
          title={isCallLink ? 'The call you are in' : undefined}
          removeLabel={isCallLink ? `Don't link to ${meeting.title}` : undefined}
          onRemove={isCallLink ? onUnlinkCall : undefined}
        />
      )}
    </div>
  );
};
