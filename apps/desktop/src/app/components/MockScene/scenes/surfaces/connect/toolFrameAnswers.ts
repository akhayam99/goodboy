export const TOOL_FRAME_ANSWERS: Readonly<Record<string, unknown>> = {
  tool_need_answer: ['scene-need'],
  linear_key_proof: {
    viewer: {
      id: 'scene-robin',
      name: 'Robin Hale',
      email: 'robin@harborline.dev',
      organization: { urlKey: 'harborline', name: 'Harborline' },
    },
    issues: [
      { identifier: 'HBL-412', title: 'Retried webhooks post a second credit' },
      { identifier: 'HBL-409', title: 'Settlement export rounds a cent off' },
      { identifier: 'HBL-397', title: 'Rotate the processor signing secret' },
    ],
  },
  jira_validate_connection: {
    accountId: 'scene-robin',
    displayName: 'Robin Hale',
    emailAddress: null,
    avatarUrls: null,
    active: true,
  },
  jira_list_projects: [
    { id: '1', key: 'HBL', name: 'Harborline' },
    { id: '2', key: 'PAY', name: 'Payments' },
  ],
  slack_token_proof: {
    connection: { teamId: 'T1', teamName: 'Harborline', userId: 'U1', userName: 'robin' },
    scopes: ['channels:read', 'channels:history', 'users:read'],
  },
};
