import type { ProjectScript } from '@goodboy/types';
import type { RunnableScript } from './buildSessionScripts';
import { classifyScript } from './classifyScript';
import { extractPreviewLine } from './extractPreviewLine';

type Params = {
  readonly script: ProjectScript;
};

export const runnableOfSaved = ({ script }: Params): RunnableScript => {
  const preview = extractPreviewLine({ body: script.body });
  return {
    key: script.id,
    kind: 'saved',
    name: script.name,
    body: preview,
    invocation: preview,
    manager: '',
    source: 'saved',
    packageName: '',
    relDir: '',
    category: classifyScript({ name: script.name, command: preview }),
    savedId: script.id,
  };
};
