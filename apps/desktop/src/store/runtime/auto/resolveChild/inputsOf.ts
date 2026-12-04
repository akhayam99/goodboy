import type { KickoffArtifactInput } from '@goodboy/core/auto';
import { getAutoArtifact, readAutoArtifactLiveState, type AutoTree } from '@goodboy/db';
import { brandId, type ArtifactId } from '@goodboy/types';
import type { AdmitChildInput } from '../admit';
import type { AgentVerbContext } from '../verbContext';

type InputsParams = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly artifactIds: ReadonlyArray<string>;
};

type ResolvedInputs = Readonly<{
  refs: AdmitChildInput['inputArtifacts'];
  bodies: ReadonlyArray<KickoffArtifactInput>;
}>;

export const inputsOf = async ({
  ctx,
  tree,
  artifactIds,
}: InputsParams): Promise<ResolvedInputs> => {
  const refs: Array<AdmitChildInput['inputArtifacts'][number]> = [];
  const bodies: KickoffArtifactInput[] = [];
  for (const artifactId of artifactIds) {
    const id = brandId<ArtifactId>({ value: artifactId });
    const registered = await getAutoArtifact({ db: ctx.db, artifactId: id });
    const live = await readAutoArtifactLiveState({ db: ctx.db, artifactId: id });
    if (registered === null || registered.treeId !== tree.id || live === null) {
      refs.push({ artifactId: id, revision: 0 });
      continue;
    }
    refs.push({ artifactId: id, revision: live.revision });
    bodies.push({
      artifactId,
      kind: registered.kind,
      title: live.title,
      revision: live.revision,
      body: live.sourceText,
    });
  }
  return { refs, bodies };
};
