import type { Session } from '@goodboy/types';
import { ComposerAttachments } from '../../../../../shared/components/ComposerSurface/ComposerAttachments';
import type { PromptFieldFiles } from '../../../../../shared/components/PromptField';
import { useSessionFigmaFrame } from '../hooks/useSessionFigmaFrame';
import { FigmaDesignChip } from './FigmaDesignChip';
import { FigmaReadNotice } from './FigmaReadNotice';

type Props = {
  readonly session: Session;
  readonly files: PromptFieldFiles;
};

export const ComposerAttachmentsRow = ({ session, files }: Props) => {
  const figmaUrl = useSessionFigmaFrame({ sessionId: session.id });
  return (
    <ComposerAttachments
      attachments={files.attachments}
      onRemove={files.onRemove}
      extra={
        figmaUrl === null ? null : (
          <>
            <FigmaDesignChip sessionId={session.id} />
            <FigmaReadNotice sessionId={session.id} />
          </>
        )
      }
    />
  );
};
