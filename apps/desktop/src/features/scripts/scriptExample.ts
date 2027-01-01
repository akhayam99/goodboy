import { isWindows } from '../../shared/platform/isWindows';

const BASH_EXAMPLE = '#!/usr/bin/env bash\nset -euo pipefail\npnpm test';
const ANY_SHELL_EXAMPLE = 'pnpm install\npnpm test';

export const scriptExample = (): string => (isWindows() ? ANY_SHELL_EXAMPLE : BASH_EXAMPLE);
