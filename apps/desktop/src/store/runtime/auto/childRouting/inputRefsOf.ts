import type { AutoDelegation } from '@goodboy/db';
import { isRecord } from '@goodboy/types/helpers';

type Params = {
  readonly delegation: AutoDelegation;
};

export const inputRefsOf = ({ delegation }: Params) => {
  const inputs = delegation.request['inputArtifacts'];
  return (Array.isArray(inputs) ? inputs : []).flatMap((input: unknown) =>
    isRecord(input) &&
    typeof input['artifactId'] === 'string' &&
    typeof input['revision'] === 'number'
      ? [{ artifactId: input['artifactId'], revision: input['revision'] }]
      : [],
  );
};
