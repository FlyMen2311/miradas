import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { smallerSide } from './photo-state';

/** Sending takes longer than the other answers, above all with a weak signal. */
export const UPLOAD_LIMIT_MS = 60_000;

const PICK: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  quality: 1,
};

/** A smaller JPEG copy of what was chosen: less to send, and a format the server reads (not HEIC). */
async function prepare({ uri, width, height }: ImagePicker.ImagePickerAsset): Promise<string> {
  const context = ImageManipulator.manipulate(uri);
  const side = smallerSide(width, height);
  if (side) context.resize(side);
  const image = await context.renderAsync();
  const copy = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
  forgetPhoto(uri);
  return copy.uri;
}

/** Erases the app's own temporary copy, never a photo of the gallery. */
export function forgetPhoto(uri: string): void {
  try {
    if (uri.startsWith(Paths.cache.uri)) new File(uri).delete();
  } catch {
    // Already gone: the system also empties that folder.
  }
}

export type Source = 'camera' | 'selfie' | 'gallery';

/**
 * Null if the person went back without choosing. `whole` skips the system's own crop: on iOS it is always a square, which
 * would cut a document, and it leaves the photo as it was taken in the phone, next to the cropped one.
 */
export async function pickPhoto(
  from: Source,
  { whole = false } = {},
): Promise<{ uri: string } | { error: 'noCamera' | 'unreadable' } | null> {
  try {
    // The camera's permission is asked for only now; the system's gallery needs none (spec 002, FR-011).
    if (from !== 'gallery' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
      return { error: 'noCamera' };
    }
    const cameraType =
      from === 'selfie' ? ImagePicker.CameraType.front : ImagePicker.CameraType.back;
    const result = await (from === 'gallery'
      ? ImagePicker.launchImageLibraryAsync({ ...PICK, allowsEditing: !whole })
      : ImagePicker.launchCameraAsync({ ...PICK, allowsEditing: !whole, cameraType }));
    const asset = result.assets?.[0];
    return asset ? { uri: await prepare(asset) } : null;
  } catch {
    return { error: 'unreadable' };
  }
}

/** The generated client only knows the web's Blob; expo's File goes in as it is. */
export function photoForm<Name extends string>(uris: Record<Name, string>) {
  const files = Object.entries<string>(uris).map(
    ([name, uri]) => [name, new File(uri) as unknown as Blob] as const,
  );
  return {
    body: Object.fromEntries(files) as Record<Name, Blob>,
    bodySerializer: () => {
      const form = new FormData();
      for (const [name, file] of files) form.append(name, file);
      return form;
    },
  };
}
