import type { MenuEntry } from '@goodboy/ui';
import { PromptFieldAttach } from './PromptFieldAttach';
import { PromptFieldPlus } from './PromptFieldPlus';
import type { PromptFieldFiles as Files } from './index';

type Props = {
  readonly files: Files;
  readonly noun: string;
  readonly isDisabled: boolean;
  readonly isAttachFull: boolean;
  readonly accept: string;
  readonly plus: ReadonlyArray<MenuEntry> | undefined;
};

export const PromptFieldFiles = ({
  files,
  noun,
  isDisabled,
  isAttachFull,
  accept,
  plus,
}: Props) => (
  <>
    {plus === undefined ? (
      <PromptFieldAttach files={files} noun={noun} isDisabled={isDisabled || isAttachFull} />
    ) : (
      <PromptFieldPlus
        files={files}
        noun={noun}
        isDisabled={isDisabled}
        isAttachFull={isAttachFull}
        entries={plus}
      />
    )}
    <input
      ref={files.fileInputRef}
      type="file"
      accept={accept}
      multiple
      aria-label={`Choose ${noun} to attach`}
      tabIndex={-1}
      className="hidden"
      onChange={files.onFileInputChange}
    />
  </>
);
