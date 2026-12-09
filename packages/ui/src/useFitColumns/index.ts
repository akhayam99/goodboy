import { useContext } from 'react';
import {
  FitColumnsContext,
  type FitColumnsValue,
} from '../components/FitColumns/fitColumnsContext';

type Params = Record<never, never>;

export const useFitColumns = ({}: Params): FitColumnsValue => {
  const value = useContext(FitColumnsContext);
  if (value === null) {
    throw new Error('useFitColumns needs a FitColumns ancestor');
  }
  return value;
};
