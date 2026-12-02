type Params = {
  readonly label: string;
  readonly noun: string;
  readonly url: string | null;
};

export const hostChecksDescriptionOf = ({ label, noun, url }: Params): string => {
  if (url === null) {
    return `${label} holds the ${noun} for this branch.`;
  }
  return `Open the branch on ${label} to read its ${noun}.`;
};
