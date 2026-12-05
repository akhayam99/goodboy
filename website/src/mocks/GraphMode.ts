import type { ProviderId } from '../components/BrandIcons';
import type { AgentKind } from './kit/spec';

export type GraphMode = {
  readonly key: 'one' | 'two' | 'many';
  readonly label: string;
  readonly task: string;
  readonly lastCol: number;
  readonly lanes: ReadonlyArray<{
    readonly id: string;
    readonly repo: string;
    readonly branch: string;
    readonly hue: number;
  }>;
  readonly nodes: ReadonlyArray<{
    readonly id: string;
    readonly kind: AgentKind | 'lead' | 'repo' | 'task' | 'more';
    readonly col: number;
    readonly y: number;
    readonly lane?: string;
    readonly worktree?: string;
    readonly text?: string;
    readonly model?: { readonly provider: ProviderId; readonly name: string };
    readonly parents: ReadonlyArray<string>;
  }>;
};
