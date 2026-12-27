import type { ImportedMessage } from '@goodboy/core/session-import';
import { MetaRow } from '@goodboy/ui';
import { formatDateTime } from '../../../../shared/utils/time/formatDateTime';

type Props = {
  readonly label: string;
  readonly message: ImportedMessage;
};

const PREVIEW_CHARS = 600;

export const ImportMessage = ({ label, message }: Props) => (
  <div className="flex min-w-0 flex-col gap-tight">
    <MetaRow
      items={[
        label,
        message.at === null ? null : formatDateTime({ at: message.at, hasYear: true }),
      ]}
    />
    <p className="line-clamp-3 whitespace-pre-wrap break-words text-ui text-foreground">
      {message.text.slice(0, PREVIEW_CHARS)}
    </p>
  </div>
);
