import type { ImportedConversation } from '@goodboy/core/session-import';
import { Button, Notice } from '@goodboy/ui';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import type { EarlierImport } from '../../hooks/useSessionImport';
import { importLeftOutLinesOf } from '../../importLeftOutLinesOf';
import { SESSION_IMPORT_NAMES } from '../../sessionImportNames';

type Props = {
  readonly conversation: ImportedConversation;
  readonly earlier: EarlierImport;
  readonly isDisabled: boolean;
  readonly onOpenEarlier: () => void;
};

export const ImportNotices = ({ conversation, earlier, isDisabled, onOpenEarlier }: Props) => {
  const lines = importLeftOutLinesOf({ conversation });

  return (
    <div className="flex min-w-0 flex-col gap-tight">
      {earlier.kind === 'found' ? (
        <Notice
          tone="warning"
          placement="inline"
          title="You already imported this session."
          actions={
            <Button
              variant="ghost"
              size="sm"
              intent={actionIntentOf({ verb: SESSION_IMPORT_NAMES.openEarlier })}
              disabled={isDisabled}
              onClick={onOpenEarlier}
            >
              {SESSION_IMPORT_NAMES.openEarlier}
            </Button>
          }
        />
      ) : null}
      {earlier.kind === 'unknown' ? (
        <Notice
          tone="warning"
          placement="inline"
          title="Couldn't check if you already imported this session."
        />
      ) : null}
      {lines.map((line) => (
        <Notice key={line} tone="warning" placement="inline" title={line} />
      ))}
      <p className="text-meta text-muted-foreground">
        Goodboy imports the messages, not the tool calls or images. Your next message carries the
        recent part to the agent. Past cost isn&apos;t counted.
      </p>
    </div>
  );
};
