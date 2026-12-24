import { type Me, putPhoto } from '@miradas/api-client';
import Camera from 'lucide-react-native/icons/camera';
import Images from 'lucide-react-native/icons/images';
import { type ReactNode, useEffect, useReducer, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Image, Linking, View } from 'react-native';
import { answered } from '@/features/api/answered';
import { authClient } from '@/features/auth/auth-client';
import { Button } from '@/ui/button';
import { CancelButton } from '@/ui/cancel-button';
import { FormScreen } from '@/ui/form-screen';
import { Text } from '@/ui/text';
import { RejectedPhoto } from './photo-note';
import { initialPhoto, photoReducer, photoResult } from './photo-state';
import { photoForm, pickPhoto, UPLOAD_LIMIT_MS } from './pick-photo';

export function PhotoScreen({
  me,
  onSaved,
  onCancel,
  children,
}: {
  me: Me;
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
    const picked = await pickPhoto(from);
    if (!picked) return;
    dispatch('uri' in picked ? { type: 'picked', ...picked } : { type: 'failed', ...picked });
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: one upload each time saving starts.
  useEffect(() => {
    const { uri, busy } = state;
    if (!busy || !uri) return;
    let current = true;
    answered((signal) => putPhoto({ ...photoForm({ photo: uri }), signal }), UPLOAD_LIMIT_MS).then(
      (answer) => {
        if (!current) return;
        const result = photoResult(answer?.response?.status);
        if (result === 'saved' && answer?.data) onSaved(answer.data);
        else if (result === 'signed-out') authClient.signOut();
        else dispatch({ type: 'failed', error: result === 'saved' ? 'offline' : result });
      },
    );
    return () => {
      current = false;
    };
  }, [state.busy]);

  return (
    <FormScreen title={t('photo.title')} body={t('photo.body')}>
      {!state.uri && <RejectedPhoto photo={me.newPhoto} />}
      {state.uri && <Preview key={state.uri} uri={state.uri} label={t('photo.preview')} />}
      {message && (
        <Text accessibilityLiveRegion="polite" variant="strong">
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
          <Button icon={Camera} label={t('photo.camera')} onPress={() => pick('camera')} />
          <Button
            kind="secondary"
            icon={Images}
            label={t('photo.gallery')}
            onPress={() => pick('gallery')}
          />
        </View>
      )}
      {onCancel && <CancelButton disabled={state.busy} onPress={onCancel} />}
      {children}
    </FormScreen>
  );
}

/** The whole photo, with its own shape: the round corners are the picture's, not those of an empty box around it. */
function Preview({ uri, label }: { uri: string; label: string }) {
  const [shape, setShape] = useState(1);
  return (
    <View className="aspect-square w-full items-center justify-center">
      <Image
        source={{ uri }}
        accessibilityLabel={label}
        className={`rounded-button ${shape < 1 ? 'h-full' : 'w-full'}`}
        style={{ aspectRatio: shape }}
        onLoad={({ nativeEvent: { source } }) => {
          if (source.width > 0 && source.height > 0) setShape(source.width / source.height);
        }}
      />
    </View>
  );
}
