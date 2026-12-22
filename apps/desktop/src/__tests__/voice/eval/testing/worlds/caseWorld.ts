import type { AppStore } from '../../../../../store/store';
import type { EvalCase } from '../../voiceEvalTypes';
import type { evalFixture } from '../evalWorld';

export type CaseWorld = {
  readonly state: Partial<AppStore>;
  readonly invoke: { readonly [command: string]: () => unknown };
  readonly warm: () => Promise<void>;
};

export type WorldParams = {
  readonly fx: ReturnType<typeof evalFixture>;
  readonly evalCase: EvalCase;
  readonly commandId: string;
};

export type WorldBuilder = (params: WorldParams) => CaseWorld | null;
