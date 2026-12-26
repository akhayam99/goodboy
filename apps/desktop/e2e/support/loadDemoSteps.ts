import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Window } from 'happy-dom';
import { build } from 'vite';
import type { DemoChapter } from '../../src/app/components/MockScene/demo/demoChapters';
import { stepNumberOf } from '../../src/app/components/MockScene/demo/hints/stepNumberOf';
import type { DemoStep } from './demoStep';

type ChaptersModule = {
  readonly DEMO_CHAPTERS: ReadonlyArray<DemoChapter>;
};

type ChaptersParams = {
  readonly chapters: ReadonlyArray<DemoChapter>;
};

type FolderParams = {
  readonly folder: string;
};

const ROOT = resolve(import.meta.dirname, '../..');
const WORK_FOLDER = join(ROOT, 'node_modules/.e2e');
const ENTRY = 'src/app/components/MockScene/demo/demoChapters.ts';

type TextParams = {
  readonly text: string;
};

const BOLD = /\*\*([^*]+)\*\*/;

const plainText = ({ text }: TextParams): string => text.replaceAll('**', '');

const wordOf = ({ text }: TextParams): string | null => BOLD.exec(text)?.[1] ?? null;

const stepsOf = ({ chapters }: ChaptersParams): ReadonlyArray<DemoStep> =>
  chapters.flatMap((chapter) =>
    chapter.hints.map((hint, index) => ({
      id: hint.id,
      groupId: chapter.id,
      groupTitle: chapter.title,
      tick: chapter.tick,
      instruction: plainText({ text: hint.instruction }),
      word: wordOf({ text: hint.instruction }),
      limitMs: hint.limitMs,
      ...stepNumberOf({ chapters, hintId: hint.id }),
      isLastOfGroup: index === chapter.hints.length - 1,
    })),
  );

const bundleChapters = async ({ folder }: FolderParams): Promise<string> => {
  await build({
    configFile: false,
    root: ROOT,
    publicDir: false,
    logLevel: 'error',
    define: { __APP_VERSION__: JSON.stringify('0.0.0') },
    build: {
      ssr: ENTRY,
      outDir: folder,
      minify: false,
      target: 'esnext',
      rolldownOptions: { output: { codeSplitting: false, entryFileNames: 'chapters.mjs' } },
    },
  });
  return pathToFileURL(join(folder, 'chapters.mjs')).href;
};

export const loadDemoSteps = async (): Promise<ReadonlyArray<DemoStep>> => {
  await mkdir(WORK_FOLDER, { recursive: true });
  const folder = await mkdtemp(join(WORK_FOLDER, 'demo-steps-'));
  const view = new Window({ url: 'http://localhost/' });
  try {
    const href = await bundleChapters({ folder });
    Reflect.set(globalThis, 'window', view);
    const { DEMO_CHAPTERS }: ChaptersModule = await import(href);
    return stepsOf({ chapters: DEMO_CHAPTERS });
  } finally {
    Reflect.deleteProperty(globalThis, 'window');
    await view.happyDOM.close();
    await rm(folder, { recursive: true, force: true });
  }
};
