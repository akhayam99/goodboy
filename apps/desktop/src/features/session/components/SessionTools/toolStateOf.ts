type ToolState = 'rest' | 'pressed';

type Params = {
  readonly isOpen: boolean;
};

export const toolStateOf = ({ isOpen }: Params): ToolState => (isOpen ? 'pressed' : 'rest');
