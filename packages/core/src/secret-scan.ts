import type { SecretKind } from '@goodboy/types';

type PatternRule = {
  readonly kind: SecretKind;
  readonly pattern: RegExp;
};

const PATTERN_RULES: ReadonlyArray<PatternRule> = [
  {
    kind: 'github-token',
    pattern:
      /(?<![A-Za-z0-9])ghs_[A-Za-z0-9]{1,40}_eyJ[A-Za-z0-9_-]{5,2000}\.eyJ[A-Za-z0-9_-]{5,2000}\.[A-Za-z0-9_-]{5,2000}\b/g,
  },
  { kind: 'github-token', pattern: /(?<![A-Za-z0-9])gh[pousr]_[A-Za-z0-9]{20,}/g },
  {
    kind: 'github-fine-grained-token',
    pattern: /(?<![A-Za-z0-9])github_pat_[A-Za-z0-9_]{20,}\b/g,
  },
  { kind: 'openai-key', pattern: /(?<![A-Za-z0-9])sk-[A-Za-z0-9]{20,}/g },
  {
    kind: 'openai-key',
    pattern:
      /(?<![A-Za-z0-9])sk-(?:proj|svcacct|admin)-(?=[A-Za-z_-]{0,60}[0-9])(?=[a-z0-9_-]{0,60}[A-Z])[A-Za-z0-9_-]{40,}\b/g,
  },
  { kind: 'generic-secret', pattern: /(?<![A-Za-z0-9])(sk-ant-[A-Za-z0-9_-]{12,})/g },
  { kind: 'slack-bot-token', pattern: /(?<![A-Za-z0-9])xoxb-[A-Za-z0-9-]{9,}[A-Za-z0-9]/g },
  { kind: 'slack-user-token', pattern: /(?<![A-Za-z0-9])xoxp-[A-Za-z0-9-]{9,}[A-Za-z0-9]/g },
  {
    kind: 'generic-secret',
    pattern: /(?<![A-Za-z0-9])(xoxe-[0-9]-[A-Za-z0-9-]{9,}[A-Za-z0-9])/g,
  },
  {
    kind: 'generic-secret',
    pattern: /(?<![A-Za-z0-9])(xapp-[0-9]-[A-Za-z0-9-]{9,}[A-Za-z0-9])/g,
  },
  {
    kind: 'generic-secret',
    pattern: /(?<![A-Za-z0-9])((?:xoxc|xwfp)-[0-9][A-Za-z0-9-]{8,}[A-Za-z0-9])/g,
  },
  {
    kind: 'generic-secret',
    pattern: /(?<![A-Za-z0-9])(xoxd-(?=[A-Za-z%+/=_-]{0,60}[0-9])[A-Za-z0-9%+/=_-]{20,})/g,
  },
  { kind: 'linear-api-key', pattern: /(?<![A-Za-z0-9])lin_api_[A-Za-z0-9]{20,}/g },
  { kind: 'gitlab-token', pattern: /(?<![A-Za-z0-9])glpat-[A-Za-z0-9_-]{20,}\b/g },
  { kind: 'aws-access-key', pattern: /(?<![A-Za-z0-9])AKIA[0-9A-Z]{16}(?![A-Za-z0-9])/g },
  { kind: 'private-key', pattern: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/g },
  {
    kind: 'jwt',
    pattern:
      /(?<![A-Za-z0-9_-])(?=[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\b)[A-Za-z0-9_-]*?(?<![A-Za-z0-9]_?)(eyJ[A-Za-z0-9_-]{5,}\.eyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\b)/g,
  },
  {
    kind: 'generic-secret',
    pattern: /\b[A-Z][A-Z0-9_]*(?:KEY|TOKEN|SECRET)\s*=\s*["']?([A-Za-z0-9\-_./+]{16,})["']?/g,
  },
];

export type SecretMatch = {
  readonly kind: SecretKind;
  readonly value: string;
};

export const findSecretMatches = ({
  text,
}: {
  readonly text: string;
}): ReadonlyArray<SecretMatch> => {
  const matches: Array<SecretMatch> = [];
  for (const rule of PATTERN_RULES) {
    for (const match of text.matchAll(rule.pattern)) {
      const value = match[1] ?? match[0];
      if (value.length === 0) {
        continue;
      }
      matches.push({ kind: rule.kind, value });
    }
  }
  return matches;
};

const digestHex = async ({ text }: { readonly text: string }): Promise<string> => {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), (value) => value.toString(16).padStart(2, '0')).join('');
};

export type SecretFinding = {
  readonly secretKind: SecretKind;
  readonly fingerprint: string;
  readonly last4: string;
};

export const scanTextForSecrets = async ({
  text,
}: {
  readonly text: string;
}): Promise<ReadonlyArray<SecretFinding>> => {
  const matches = findSecretMatches({ text });
  const seen = new Set<string>();
  const findings: Array<SecretFinding> = [];
  for (const match of matches) {
    const fingerprint = await digestHex({ text: match.value });
    const key = `${match.kind}:${fingerprint}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    findings.push({
      secretKind: match.kind,
      fingerprint,
      last4: match.value.slice(-4),
    });
  }
  return findings;
};
