import { AUTO_NOTED_CODE } from '@goodboy/core/auto';
import type { AutoDelegation, AutoTree } from '@goodboy/db';
import { writeRefusal } from '../mount/writeRefusal';
import type { DeniedAsk } from '../ports';
import type { AgentVerbContext } from '../verbContext';

type Params = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly delegation: Pick<AutoDelegation, 'role'>;
  readonly denied: ReadonlyArray<DeniedAsk>;
  readonly isAtOnce?: boolean;
};

type TextParams = {
  readonly role: string;
  readonly ask: DeniedAsk;
  readonly isAtOnce: boolean;
};

const deniedAskTextOf = ({ role, ask, isAtOnce }: TextParams): string => {
  const asked = `App fact: the ${role} asked to run \`${ask.call}\` and`;
  if (ask.fact === undefined) {
    return `${asked} nobody answered, so it was denied and not run. Ask the user, or give it to the job whose row covers it.`;
  }
  return isAtOnce
    ? `${asked} it was refused at once and not run, because no yes of the user can reach that job. ${ask.fact}`
    : `${asked} nobody answered. ${ask.fact}`;
};

export const noteDeniedAsks = async ({
  ctx,
  tree,
  delegation,
  denied,
  isAtOnce = false,
}: Params): Promise<void> => {
  for (const ask of denied) {
    await writeRefusal({
      ctx,
      tree,
      runId: ask.runId,
      action: 'ask',
      code: AUTO_NOTED_CODE,
      text: deniedAskTextOf({ role: delegation.role, ask, isAtOnce }),
      roles: [],
      joinKey: `ask-denied:${ask.toolUseId}`,
    });
  }
};
