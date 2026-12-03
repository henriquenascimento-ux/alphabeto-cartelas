import { useEffect, useState } from 'react';
import { startDevicePresence } from '../utils/devicePresence';
export function useDevicePresence() {
  const [deviceId, setDeviceId] = useState<string | null>(null);
  useEffect(() => startDevicePresence(undefined, setDeviceId), []);
  return deviceId;
}
