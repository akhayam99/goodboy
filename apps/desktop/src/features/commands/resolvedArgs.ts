export type PullRequestRef = {
  readonly repo: string;
  readonly number: number;
};

export type ResolvedValue = string | number | PullRequestRef;

export type ResolvedArgs = { readonly [name: string]: ResolvedValue };
