type Params = Readonly<{
  count: number;
  isStuck: boolean;
}>;

export type WindowCloseCopy = Readonly<{
  title: string;
  description: string;
  confirmLabel: string;
}>;

export const windowCloseCopyOf = ({ count, isStuck }: Params): WindowCloseCopy => {
  const work = count === 1 ? '1 agent' : `${count} agents`;
  if (isStuck) {
    return {
      title: `${work} did not stop`,
      description:
        count === 1
          ? 'It is still running. Close anyway and it goes on without this window.'
          : 'They are still running. Close anyway and they go on without this window.',
      confirmLabel: 'Close anyway',
    };
  }
  return {
    title: `${work} still working in this window`,
    description:
      count === 1
        ? 'Stop it to close the window. What it wrote is kept, and Continue picks it up.'
        : 'Stop them to close the window. What they wrote is kept, and Continue picks them up.',
    confirmLabel: `Stop ${work}`,
  };
};

type QuitParams = Pick<Params, 'count'>;

export const appQuitCopyOf = ({ count }: QuitParams): WindowCloseCopy => {
  const work = count === 1 ? '1 agent' : `${count} agents`;
  return {
    title: `${work} still at work`,
    description:
      count === 1
        ? 'Quit stops it. What it wrote is kept, and Continue picks it up when you are back.'
        : 'Quit stops them. What they wrote is kept, and Continue picks them up when you are back.',
    confirmLabel: `Stop ${work} and quit`,
  };
};
