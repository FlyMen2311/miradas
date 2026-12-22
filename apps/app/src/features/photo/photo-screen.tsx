import { type Me, putPhoto } from '@miradas/api-client';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { type ReactNode, useEffect, useReducer } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Image, Linking, View } from 'react-native';
import { answered } from '@/features/api/answered';
import { authClient } from '@/features/auth/auth-client';
import { Button } from '@/ui/button';
import { CancelButton } from '@/ui/cancel-button';
import { FormScreen } from '@/ui/form-screen';
import { Text } from '@/ui/text';
import { initialPhoto, photoReducer, photoResult, smallerSide } from './photo-state';

/** Sending takes longer than the other answers, above all with a weak signal. */
const UPLOAD_LIMIT_MS = 60_000;

const PICK: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  // The system's own crop.
  allowsEditing: true,
  quality: 1,
};

/** A smaller JPEG copy of what was chosen: less to send, and a format the server reads (not HEIC). */
async function prepare({ uri, width, height }: ImagePicker.ImagePickerAsset): Promise<string> {
  const context = ImageManipulator.manipulate(uri);
  const side = smallerSide(width, height);
  if (side) context.resize(side);
  const image = await context.renderAsync();
  return (await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 })).uri;
}

export function PhotoScreen({
  onSaved,
  onCancel,
  children,
}: {
  onSaved: (me: Me) => void;
  onCancel?: () => void;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const [state, dispatch] = useReducer(photoReducer, initialPhoto);
  const message = state.error ? t(`photo.error.${state.error}`) : undefined;

  useEffect(() => {
    if (message) AccessibilityInfo.announceForAccessibility(message);
  }, [message]);

  const pick = async (from: 'camera' | 'gallery') => {
    try {
      // The camera's permission is asked for only now; the system's gallery needs none (FR-011).
      if (from === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
        dispatch({ type: 'failed', error: 'noCamera' });
        return;
      }
      const result = await (from === 'camera'
        ? ImagePicker.launchCameraAsync(PICK)
        : ImagePicker.launchImageLibraryAsync(PICK));
      const asset = result.assets?.[0];
      if (asset) dispatch({ type: 'picked', uri: await prepare(asset) });
    } catch {
      dispatch({ type: 'failed', error: 'unreadable' });
    }
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: one upload each time saving starts.
  useEffect(() => {
    const { uri, busy } = state;
    if (!busy || !uri) return;
    let current = true;
    const file = new File(uri) as unknown as Blob;
    answered(
      (signal) =>
        putPhoto({
          body: { photo: file },
          // The generated serializer only knows the web's Blob; expo's File goes in as it is.
          bodySerializer: () => {
            const form = new FormData();
            form.append('photo', file);
            return form;
          },
          signal,
        }),
      UPLOAD_LIMIT_MS,
    ).then((answer) => {
      if (!current) return;
      const result = photoResult(answer?.response?.status);
      if (result === 'saved' && answer?.data) onSaved(answer.data);
      else if (result === 'signed-out') authClient.signOut();
      else dispatch({ type: 'failed', error: result === 'saved' ? 'offline' : result });
    });
    return () => {
      current = false;
    };
  }, [state.busy]);

  return (
    <FormScreen title={t('photo.title')} body={t('photo.body')}>
      {state.uri && (
        <Image
          source={{ uri: state.uri }}
          accessibilityLabel={t('photo.preview')}
          className="aspect-square w-full rounded-button"
          resizeMode="contain"
        />
      )}
      {message && (
        <Text accessibilityLiveRegion="polite" className="font-medium">
          {message}
        </Text>
      )}
      {state.error === 'noCamera' && (
        <Button
          kind="secondary"
          label={t('photo.settings')}
          onPress={() => Linking.openSettings()}
        />
      )}
      {state.uri ? (
        <View className="gap-3">
          <Button
            label={t(state.busy ? 'photo.saving' : 'photo.save')}
            disabled={state.busy}
            onPress={() => dispatch({ type: 'save' })}
          />
          <Button
            kind="secondary"
            label={t('photo.another')}
            disabled={state.busy}
            onPress={() => dispatch({ type: 'discard' })}
          />
        </View>
      ) : (
        <View className="gap-3">
          <Button label={t('photo.camera')} onPress={() => pick('camera')} />
          <Button kind="secondary" label={t('photo.gallery')} onPress={() => pick('gallery')} />
        </View>
      )}
      {onCancel && <CancelButton disabled={state.busy} onPress={onCancel} />}
      {children}
    </FormScreen>
  );
}
