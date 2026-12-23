export const RESOLVE_ITEM_LABEL = {
  rereadInstruction: 'Read this comment again and fix it.',
} as const;

export const shortSha = ({ sha }: { readonly sha: string }): string => sha.slice(0, 7);
