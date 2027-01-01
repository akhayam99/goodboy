import { useEffect } from 'react';
import { useAppStore } from '../../../../../store';
import { applyDocumentTheme } from '../../../../../shared/lib/theme';
import { NewSessionPageScene } from '../u24/NewSessionPageScene';

type Props = {
  readonly theme: 'dark' | 'light';
};

const PAGE = { choice: 'task', goal: 'Add a pricing page' } as const;

export const NewFolderSessionScene = ({ theme }: Props) => {
  useEffect(() => {
    applyDocumentTheme({ theme });
    const [first] = useAppStore.getState().projects;
    if (first === undefined) {
      return;
    }
    useAppStore.setState({
      projects: [
        { ...first, name: 'harborline', rootPath: '/mock/Projects/harborline', kind: 'folder' },
      ],
    });
  }, [theme]);

  return <NewSessionPageScene state={PAGE} />;
};
