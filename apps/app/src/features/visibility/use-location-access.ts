import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { askNotifications } from './ask-notifications';
import { type Access, judgeAccess } from './location-access';

async function readAccess(): Promise<Access> {
  const [permission, on] = await Promise.all([
    Location.getForegroundPermissionsAsync(),
    Location.hasServicesEnabledAsync(),
  ]);
  return judgeAccess(permission, on);
}

/** Read again on coming back to the app, as the person may have changed it in the settings. */
export function useLocationAccess() {
  const [access, setAccess] = useState<Access>();
  const read = useCallback(() => {
    readAccess().then(setAccess, () => setAccess('off'));
  }, []);

  useEffect(() => {
    read();
    const subscription = AppState.addEventListener('change', (now) => {
      if (now === 'active') read();
    });
    return () => subscription.remove();
  }, [read]);

  /** The system's own question, only after ours. */
  const ask = useCallback(async () => {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (granted) await askNotifications();
    read();
  }, [read]);

  return { access, ask };
}
