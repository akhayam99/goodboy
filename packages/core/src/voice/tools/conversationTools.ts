import { toolArgOf } from './toolArgOf';
import type { VoiceTool } from './voiceTool';

export const CONVERSATION_TOOLS: ReadonlyArray<VoiceTool> = [
  {
    name: 'ask',
    description: 'Asks them and waits.',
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
    description:
      'The final answer in one sentence, and up to five objects that show as rows under it.',
    access: 'say',
    isUntrusted: false,
    args: [
      toolArgOf({ name: 'text', shape: 'text' }),
      toolArgOf({ name: 'target', shape: 'object', kind: 'thing', isOptional: true }),
      toolArgOf({ name: 'target2', shape: 'object', kind: 'thing', isOptional: true }),
      toolArgOf({ name: 'target3', shape: 'object', kind: 'thing', isOptional: true }),
      toolArgOf({ name: 'target4', shape: 'object', kind: 'thing', isOptional: true }),
      toolArgOf({ name: 'target5', shape: 'object', kind: 'thing', isOptional: true }),
    ],
  },
];
