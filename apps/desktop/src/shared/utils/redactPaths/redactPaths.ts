import { isWindows } from '../../platform/isWindows';
import type { Redacted } from './redacted';
import { redactUnixPaths } from './redactUnixPaths';
import { redactWindowsPaths } from './redactWindowsPaths';

type Params = {
  readonly text: string;
  readonly source: string;
};

export const redactPaths = ({ text, source }: Params): Redacted =>
  isWindows() ? redactWindowsPaths({ text }) : redactUnixPaths({ text, source });
