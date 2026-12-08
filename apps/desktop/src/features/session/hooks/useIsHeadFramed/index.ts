import { useContext } from 'react';
import { SessionHeadSlotsContext } from '../../sessionHeadSlotsContext';

export const useIsHeadFramed = (): boolean => useContext(SessionHeadSlotsContext) !== null;
