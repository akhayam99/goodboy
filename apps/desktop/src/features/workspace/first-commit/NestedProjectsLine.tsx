import { TruncatedText } from '@goodboy/ui';

type Props = {
  readonly names: ReadonlyArray<string>;
};

export const NestedProjectsLine = ({ names }: Props) =>
  names.length === 0 ? null : (
    <TruncatedText as="p" lines={2} className="text-meta text-muted-foreground">
      {`${names.join(', ')} ${names.length === 1 ? 'has its own git and stays here' : 'have their own git and stay here'}`}
    </TruncatedText>
  );
