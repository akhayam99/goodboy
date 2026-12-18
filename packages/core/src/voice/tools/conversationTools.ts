import { toolArgOf } from './toolArgOf';
import type { VoiceTool } from './voiceTool';

export const CONVERSATION_TOOLS: ReadonlyArray<VoiceTool> = [
  {
    name: 'ask',
    description:
      'Ask the developer one short question with two or three choices, and wait for the pick.',
    access: 'ask',
    isUntrusted: false,
    args: [
      toolArgOf({ name: 'question', shape: 'text' }),
      toolArgOf({ name: 'option1', shape: 'text' }),
      toolArgOf({ name: 'option2', shape: 'text' }),
      toolArgOf({ name: 'option3', shape: 'text', isOptional: true }),
    ],
  },
  {
    name: 'say',
    description: 'Give the final answer in one sentence and stop. Optionally point at an object.',
    access: 'say',
    isUntrusted: false,
    args: [
      toolArgOf({ name: 'text', shape: 'text' }),
      toolArgOf({ name: 'target', shape: 'object', kind: 'thing', isOptional: true }),
    ],
  },
];
