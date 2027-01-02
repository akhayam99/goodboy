import { existsSync, readFileSync } from 'node:fs';
import { relative } from 'node:path';

const MOST_ENTRIES = 3;

const reasonOf = ({ messages }) => {
  const [first = '', ...rest] = (messages?.[0] ?? '').split('\n');
  const entries = rest.filter((line) => /^\s*- \S/.test(line)).slice(0, MOST_ENTRIES);
  return [first.slice(0, 160), ...entries.map((line) => line.trim())].join(' ');
};

export const redTestsOf = ({ reportPath, root }) => {
  if (!existsSync(reportPath)) {
    return [];
  }
  const { testResults } = JSON.parse(readFileSync(reportPath, 'utf8'));
  return testResults.flatMap(({ name, status, message, assertionResults }) => {
    const file = relative(root, name);
    const red = assertionResults.filter((test) => test.status === 'failed');
    if (red.length > 0) {
      return red.map(
        ({ ancestorTitles, title, failureMessages }) =>
          `${file} > ${[...ancestorTitles, title].join(' > ')}: ${reasonOf({ messages: failureMessages })}`,
      );
    }
    return status === 'failed' ? [`${file}: ${reasonOf({ messages: [message] })}`] : [];
  });
};
