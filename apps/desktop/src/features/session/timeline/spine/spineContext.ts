import type { IsoDateTime } from '@goodboy/types';
import type { SessionProjectMount } from '@goodboy/types';
import type { RunGraph } from '../../../auto/graph/runGraphTypes';
import type { AutoTreeView } from '../../../../store/slices/auto-view/state';

export type SpineLeadRun = Readonly<{
  runId: string;
  view: AutoTreeView;
  graph: RunGraph;
}>;

export type SpineContext = Readonly<{
  runIdByAgentId: ReadonlyMap<string, string>;
  mountIdByAgentId: ReadonlyMap<string, string>;
  finishedAtByAgentId: ReadonlyMap<string, IsoDateTime>;
  nameByAgentId: ReadonlyMap<string, string>;
  kindByAgentId: ReadonlyMap<string, string>;
  leadByRunId: ReadonlyMap<string, SpineLeadRun>;
  mounts: ReadonlyArray<SessionProjectMount>;
}>;
