import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

type Params = {
  readonly root: string;
};

const MARK = '<!--shared-head-->';

export const sharedHead = ({ root }: Params): Plugin => ({
  name: 'goodboy-shared-head',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) => {
      if (!html.includes(MARK)) {
        throw new Error(`sharedHead: a template is missing ${MARK}`);
      }
      const head = readFileSync(resolve(root, 'head.html'), 'utf8').trim();
      const indented = head.split('\n').map((line) => (line === '' ? line : `    ${line}`));
      return html.replace(`    ${MARK}`, indented.join('\n'));
    },
  },
});
