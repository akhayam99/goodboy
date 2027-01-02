import { execFileSync } from 'node:child_process';

export const gitOut = ({ root, args, env = {} }) => {
  const out = execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, ...env },
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  return args.includes('-z') ? out : out.trim();
};
