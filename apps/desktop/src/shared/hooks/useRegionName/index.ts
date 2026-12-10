import { useContext } from 'react';
import { StageCellNameContext } from '../../navigation/StageCellNameContext';

type Params = {
  readonly name: string;
};

export const useRegionName = ({ name }: Params): string => {
  const cellName = useContext(StageCellNameContext);
  return cellName === null ? name : `${name}, ${cellName}`;
};
