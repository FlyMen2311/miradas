// Throwaway: proves that locations keep arriving with the phone locked. Never merged.
import * as Location from 'expo-location';
import { Platform } from 'react-native';
import { startLocations } from './location-task';

const SERVER = Platform.OS === 'android' ? 'http://10.0.2.2:3999' : 'http://127.0.0.1:3999';
const tell = (what: object) =>
  fetch(SERVER, { method: 'POST', body: JSON.stringify(what) }).catch(() => undefined);

export async function probeLocation() {
  try {
    const foreground = await Location.requestForegroundPermissionsAsync();
    await tell({ foreground });
    await startLocations({ title: 'Miradas', body: 'Eres visible' }, ({ coords, mocked }) =>
      tell({ latitude: coords.latitude, accuracy: coords.accuracy, mocked }),
    );
    await tell({ started: true });
  } catch (error) {
    await tell({ error: String(error) });
  }
}
