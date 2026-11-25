import { useEffect, useState } from 'react';
import {
  initConnectivity,
  isOnline,
  subscribeOnlineStatus,
} from '../utils/connectivity';

/** Live online/offline flag shared with hybrid generate. */
export function useOnlineStatus() {
  const [online, setOnline] = useState(isOnline);

  useEffect(() => {
    void initConnectivity();
    setOnline(isOnline());
    return subscribeOnlineStatus(setOnline);
  }, []);

  return online;
}
