import type { MailAttachment } from '@goodboy/types';
import { ICON_SIZE } from '@goodboy/ui';
import { Paperclip } from '@goodboy/ui/icons';
import { formatBytes } from '../../../../shared/utils/formatBytes';

type Props = {
  readonly attachments: ReadonlyArray<MailAttachment>;
};

export const MailAttachments = ({ attachments }: Props) => {
  if (attachments.length === 0) {
    return null;
  }
  return (
    <ul aria-label="Attachments" className="flex min-w-0 flex-wrap gap-tight">
      {attachments.map((attachment, index) => (
        <li
          key={`${attachment.name}-${index}`}
          className="flex min-w-0 items-center gap-tight rounded-lg border border-border-soft px-3 py-1"
        >
          <Paperclip size={ICON_SIZE.control} aria-hidden className="text-muted-foreground" />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-ui text-foreground">{attachment.name}</span>
            <span className="text-meta tabular-nums text-faint-foreground">
              {attachment.size > 0
                ? `${formatBytes({ bytes: attachment.size })}, not opened`
                : 'Not opened'}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
};
