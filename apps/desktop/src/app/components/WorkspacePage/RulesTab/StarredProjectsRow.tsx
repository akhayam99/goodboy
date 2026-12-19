import { Band, Button } from '@goodboy/ui';
import { useAppStore } from '../../../../store';

export const StarredProjectsRow = () => {
  const amendStudio = useAppStore((state) => state.amendStudio);
  return (
    <Band inset="content" label="Projects" ariaLabel="Projects" headingLevel={2}>
      <div className="flex min-w-0 items-center justify-between gap-default">
        <p className="min-w-0 text-ui text-foreground">Starred projects and their descriptions</p>
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            amendStudio({ studio: { kind: 'workspace', tab: 'projects', section: null } })
          }
        >
          Open Projects
        </Button>
      </div>
    </Band>
  );
};
