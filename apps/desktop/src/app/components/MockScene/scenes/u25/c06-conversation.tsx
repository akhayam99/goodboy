import type { ComponentType } from 'react';
import { C06AgentScene } from './C06AgentScene';

export const U25_C06_CONVERSATION_SCENES = {
  'c06-agent-finished': () => <C06AgentScene state="finished" />,
  'c06-agent-transcript': () => <C06AgentScene state="finished" isTranscriptOpen />,
} satisfies Readonly<Record<string, ComponentType>>;
