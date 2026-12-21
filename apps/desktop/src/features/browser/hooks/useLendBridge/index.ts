import { useEffect, useState } from 'react';
import { isQueryBridgeServing } from '../../../integrations/queryBridge';

export const useLendBridge = (): boolean => {
  const [isServing, setIsServing] = useState(false);

  useEffect(() => {
    let isLive = true;
    void isQueryBridgeServing().then((isUp) => {
      if (isLive) {
        setIsServing(isUp);
      }
    });
    return () => {
      isLive = false;
    };
  }, []);

  return isServing;
};
