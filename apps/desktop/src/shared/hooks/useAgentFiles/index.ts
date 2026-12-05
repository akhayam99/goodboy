import type { PromptFieldFiles } from '../../components/PromptField';
import { CHAT_IMAGE_ACCEPT, isChatImage } from '../../utils/chatImageKinds';
import { usePromptFiles, type PromptFileFilter } from '../usePromptFiles';

export type AgentAttach = 'images' | 'files' | 'none';

export type AgentFiles = ReturnType<typeof useAgentFiles>;

type Params = {
  readonly attach: AgentAttach;
  readonly isEnabled?: boolean;
  readonly note?: string;
};

const NONE: PromptFieldFiles['attachments'] = [];

const IMAGES_ONLY: PromptFileFilter = {
  accept: CHAT_IMAGE_ACCEPT,
  noun: 'images',
  isAccepted: isChatImage,
};

export const useAgentFiles = ({ attach, isEnabled = true, note = '' }: Params) => {
  const isOn = attach !== 'none' && isEnabled;
  const prompt = usePromptFiles({
    note,
    isEnabled: isOn,
    ...(attach === 'images' && { only: IMAGES_ONLY }),
  });
  return {
    isOn,
    files: isOn ? prompt.files : undefined,
    attachments: isOn ? prompt.attachments : NONE,
    notice: prompt.notice,
    setAttachments: prompt.setAttachments,
    clear: prompt.clear,
  };
};
