import type { AutoDelegation, AutoTree } from '@goodboy/db';
import type { MessageAttachment } from '@goodboy/types';
import { childAttachmentsOf } from './attachments/childAttachmentsOf';
import type { AgentVerbContext } from './verbContext';

type Params = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly delegation: AutoDelegation;
};

export const childImagesOf = async ({
  ctx,
  tree,
  delegation,
}: Params): Promise<ReadonlyArray<MessageAttachment>> =>
  (await childAttachmentsOf({ db: ctx.db, tree, delegation })).attached;
