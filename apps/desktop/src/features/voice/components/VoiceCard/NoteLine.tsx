import { useNoteSeen } from '../../hooks/useNoteSeen';

type Props = {
  readonly text: string;
};

export const NoteLine = ({ text }: Props) => {
  useNoteSeen({ text });
  return (
    <p data-listen-note="" className="text-meta text-muted-foreground">
      {text}
    </p>
  );
};
