import { shellQuote } from '../suggestions/signals/shellQuote';

type Params = {
  readonly manager: string;
  readonly packageName: string;
  readonly relDir: string;
  readonly name: string;
};

export const workspaceInvocation = ({ manager, packageName, relDir, name }: Params): string => {
  const script = shellQuote({ text: name });
  if (relDir === '') {
    return manager === 'composer' ? `composer run-script ${script}` : `${manager} run ${script}`;
  }
  const pkg = shellQuote({ text: packageName });
  const dir = shellQuote({ text: relDir });
  switch (manager) {
    case 'yarn':
      return `yarn workspace ${pkg} run ${script}`;
    case 'pnpm':
      return `pnpm --filter ${pkg} run ${script}`;
    case 'npm':
      return `npm run ${script} --workspace ${dir}`;
    case 'bun':
      return `bun run --filter ${pkg} ${script}`;
    case 'composer':
      return `composer run-script ${script} -d ${dir}`;
    default:
      return `${manager} run ${script}`;
  }
};
