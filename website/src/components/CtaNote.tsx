import './CtaNote.css';

type Props = {
  readonly text: string;
  readonly isTouchOnly?: boolean;
};

export const CtaNote = ({ text, isTouchOnly = false }: Props) => (
  <p className={isTouchOnly ? 'ctaNote onlyCoarse' : 'ctaNote'}>{text}</p>
);
