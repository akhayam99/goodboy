const STAND_IN = 'glpat-stand-in';

export const CONNECT_SCENE_TOKENS = {
  gitlab: STAND_IN,
  github: ['ghp', 'stand', 'in'].join('_'),
} as const;

const PROOF = {
  user: { id: 7, username: 'platform-lead', name: 'Platform Lead' },
  scopes: ['read_api'],
  expiresAt: '2027-12-12',
  projectCount: 14,
  knownProject: 'payments-api',
  issueCount: 3,
  issues: [
    {
      reference: 'northwind/payments-api#212',
      title: 'Retried webhooks post a second credit',
    },
    { reference: 'northwind/payments-api#209', title: 'Settlement export rounds a cent off' },
    { reference: 'northwind/payments-api#197', title: 'Rotate the processor signing secret' },
  ],
};

export const CONNECT_SCENE_ANSWERS = {
  proof: PROOF,
  other: { ...PROOF, user: { id: 9, username: 'dana-r', name: 'Dana R.' } },
} as const;
