import type { ReactNode } from 'react';
import { ATTACHMENT_ACCEPT } from '../../../features/chat/attachment-kinds';
import { PromptFieldAttach } from './PromptFieldAttach';
import type { PromptFieldFiles as Files } from './index';

type Props = {
  readonly files: Files;
  readonly noun: string;
  readonly isDisabled: boolean;
  readonly isAttachFull: boolean;
  readonly plus: ReactNode;
};

export const PromptFieldFiles = ({ files, noun, isDisabled, isAttachFull, plus }: Props) => (
  <>
    {plus === undefined || plus === null ? (
      <PromptFieldAttach files={files} noun={noun} isDisabled={isDisabled || isAttachFull} />
    ) : (
      plus
    )}
    <input
      ref={files.fileInputRef}
      type="file"
      accept={files.accept ?? ATTACHMENT_ACCEPT}
      multiple
      aria-label={`Choose ${noun} to attach`}
      tabIndex={-1}
      className="hidden"
      onChange={files.onFileInputChange}
    />
  </>
);
