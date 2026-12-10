import { PROJECTS } from '../u24/monitoringSeed';
import { PORTS_LEDGER, PORTS_SCANNED, PORTS_SNAPSHOT } from './portsSeed';

type AnswerParams = {
  readonly command: string;
  readonly payload: unknown;
};

export const answerOf = ({ command, payload }: AnswerParams) => {
  if (command === 'monitor_snapshot') {
    return PORTS_SNAPSHOT;
  }
  if (command === 'process_ledger_list') {
    return PORTS_LEDGER;
  }
  if (command === 'monitor_disk') {
    const paths =
      typeof payload === 'object' &&
      payload !== null &&
      'paths' in payload &&
      Array.isArray(payload.paths)
        ? payload.paths.map(String)
        : [];
    return paths.map((path, index) => ({
      path,
      bytes: (1.4 + index * 0.9) * 1024 * 1024 * 1024,
      state: 'measured',
    }));
  }
  if (command === 'monitor_watched_ports') {
    const root =
      typeof payload === 'object' && payload !== null && 'projectRoot' in payload
        ? String(payload.projectRoot)
        : '';
    const project = PROJECTS.find((item) => item.rootPath === root);
    return project === undefined ? [] : (PORTS_SCANNED[project.id] ?? []);
  }
  return null;
};
