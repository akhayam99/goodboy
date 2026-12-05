import type { CSSProperties } from 'react';
import type { GraphMode } from './GraphMode';
import { WORKSPACE_REPOS } from './WORKSPACE_REPOS';

type Props = {
  readonly mode: GraphMode;
};

type ChipStyle = CSSProperties & {
  readonly '--h': number;
  readonly '--i': number;
};

export const WorkspaceStrip = ({ mode }: Props) => {
  const touched = new Set(mode.lanes.map((lane) => lane.id));
  let order = 0;
  return (
    <ul className="wgStrip" aria-label="Repos connected to the Harborline workspace">
      {WORKSPACE_REPOS.map((repo) => {
        const isTouched = touched.has(repo.id);
        const style: ChipStyle = { '--h': repo.hue, '--i': isTouched ? order : 0 };
        order += isTouched ? 1 : 0;
        return (
          <li
            key={repo.id}
            className="wgChip"
            data-touched={isTouched ? '' : undefined}
            style={style}
          >
            <span className="wgRepoDot" aria-hidden="true" />
            <span className="wgChipName">{repo.repo}</span>
          </li>
        );
      })}
    </ul>
  );
};
