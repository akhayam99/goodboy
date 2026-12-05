import type { ComponentType } from 'react';
import { AutoChatScene } from './AutoChatScene';

export const U24_AUTO_CHAT_SCENES: Readonly<Record<string, ComponentType>> = {
  'auto-chat-revising': () => <AutoChatScene state="revising" />,
  'auto-chat-confirm': () => <AutoChatScene state="confirm" />,
};
