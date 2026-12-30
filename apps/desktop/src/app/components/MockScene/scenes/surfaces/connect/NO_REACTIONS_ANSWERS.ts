import { TOOL_FRAME_ANSWERS } from './toolFrameAnswers';

export const NO_REACTIONS_ANSWERS: Readonly<Record<string, unknown>> = {
  ...TOOL_FRAME_ANSWERS,
  slack_token_proof: {
    connection: { teamId: 'T1', teamName: 'Harborline', userId: 'U1', userName: 'robin' },
    scopes: ['channels:read', 'channels:history', 'users:read', 'chat:write'],
  },
};
