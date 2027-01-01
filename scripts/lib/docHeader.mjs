import { isAgentPage } from './docKinds.mjs';

const HEADER_LINES = 12;

const headOf = ({ text }) =>
  text
    .split('\n')
    .slice(0, HEADER_LINES)
    .map((line, index) => (index === 0 ? line : line.replace(/^> ?/, '')))
    .join(' ');

const hasQuoteStart = ({ text }) =>
  text
    .split('\n')
    .slice(0, HEADER_LINES)
    .some((line) => line.startsWith('> **Read this when**'));

export const missingHeaderLines = ({ pages }) =>
  [...pages]
    .filter(([path]) => isAgentPage({ path }))
    .filter(([, text]) => !hasQuoteStart({ text }) || !headOf({ text }).includes('**Not for**'))
    .map(
      ([path]) =>
        `${path}:1 no header in the first ${HEADER_LINES} lines: write "> **Read this when** <the task>. **Not for** <the near miss>" under the title`,
    );
