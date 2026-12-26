import type { GhRunner, GhRunOptions } from './gh';
import { GhCliError, runJson } from './gh';

const PAGE_LIMIT = 10;

const QUERY = `query($owner:String!,$name:String!,$after:String){
  repository(owner:$owner,name:$name){
    refs(refPrefix:"refs/heads/",first:100,after:$after){
      nodes{ name }
      pageInfo{ hasNextPage endCursor }
    }
  }
}`;

type Params = {
  readonly runner: GhRunner;
  readonly repoSlug: string;
  readonly opts?: GhRunOptions;
};

type RawRefs = {
  readonly nodes?: ReadonlyArray<{ readonly name: string }> | null;
  readonly pageInfo?: {
    readonly hasNextPage?: boolean;
    readonly endCursor?: string | null;
  } | null;
};

type RawBranches = {
  readonly data?: {
    readonly repository?: { readonly refs?: RawRefs | null } | null;
  } | null;
};

export type RepoBranches = {
  readonly names: ReadonlyArray<string>;
  readonly isCut: boolean;
};

export const listRepoBranches = async ({
  runner,
  repoSlug,
  opts = {},
}: Params): Promise<RepoBranches> => {
  const [owner = '', name = ''] = repoSlug.split('/');
  const names: string[] = [];
  let after: string | null = null;
  for (let page = 0; page < PAGE_LIMIT; page += 1) {
    const fields: ReadonlyArray<string> = [
      `query=${QUERY}`,
      `owner=${owner}`,
      `name=${name}`,
      ...(after === null ? [] : [`after=${after}`]),
    ];
    const raw: RawBranches = await runJson<RawBranches>({
      runner,
      args: ['api', 'graphql', ...fields.flatMap((field) => ['-f', field])],
      opts,
      shape: 'object',
    });
    const refs = raw.data?.repository?.refs;
    if (refs == null) {
      throw new GhCliError(`GitHub gave no branches of ${repoSlug}`, JSON.stringify(raw), 1);
    }
    names.push(...(refs.nodes ?? []).map((node) => node.name));
    after = refs.pageInfo?.hasNextPage === true ? (refs.pageInfo.endCursor ?? null) : null;
    if (after === null) {
      return { names, isCut: false };
    }
  }
  return { names, isCut: true };
};
