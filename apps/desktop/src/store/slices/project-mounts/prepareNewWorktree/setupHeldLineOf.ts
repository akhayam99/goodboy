import type { SetupTrust } from '../../../../features/repoTrust/readSetupTrust';

type Params = {
  readonly command: string;
  readonly trust: Exclude<SetupTrust, 'trusted'>;
};

export const setupHeldLineOf = ({ command, trust }: Params): string => {
  switch (trust) {
    case 'outside':
      return `**Setup** The app did not run \`${command}\` in this mount: its code comes from outside the repository. Do not install and do not run its scripts unless the user asked for that. This line wins over the dependencies rule.`;
    case 'waits':
      return `**Setup** The app did not run \`${command}\` in this mount: the user has not allowed this project's setup yet. Dependencies may be missing: install from the lockfile yourself.`;
    default: {
      const exhaustive: never = trust;
      return exhaustive;
    }
  }
};
