type Props = {
  readonly count: number;
};

export const LookBody = ({ count }: Props) => (
  <>
    <p>Publishing sends earlier commits too.</p>
    <p>
      {count === 1
        ? 'Anyone who can open the repository can read it.'
        : 'Anyone who can open the repository can read them.'}
    </p>
    <p>Look inside, then tick what is safe.</p>
  </>
);
