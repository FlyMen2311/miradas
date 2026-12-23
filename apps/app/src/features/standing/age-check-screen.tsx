import { sendAgeCheck } from '@miradas/api-client';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Image, Linking, View } from 'react-native';
import { answered } from '@/features/api/answered';
import { photoResult } from '@/features/photo/photo-state';
import {
  forgetPhoto,
  photoForm,
  pickPhoto,
  type Source,
  UPLOAD_LIMIT_MS,
} from '@/features/photo/pick-photo';
import { SignOut } from '@/features/profile/sign-out';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { Text } from '@/ui/text';
import { useDay } from './measure-details';
import { standing } from './standing';

type Error = 'noCamera' | 'unreadable' | 'notAPhoto' | 'tooLarge' | 'offline';

/** The covered document and a selfie, and nothing else (story 5). What was chosen stays if it cannot be sent. */
export function AgeCheckScreen({ until, onClose }: { until: string; onClose: () => void }) {
  const { t } = useTranslation();
  const day = useDay();
  const [document, setDocument] = useState<string>();
  const [selfie, setSelfie] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error>();
  const sending = useRef(false);

  // Neither stays in the phone: not the one that is replaced, nor any on leaving this screen.
  useForgotten(document);
  useForgotten(selfie);

  const fail = (what: Error) => {
    setError(what);
    AccessibilityInfo.announceForAccessibility(t(`standing.age.error.${what}`));
  };
  const pick = async (from: Source, keep: (uri: string) => void) => {
    const picked = await pickPhoto(from, { whole: true });
    if (!picked) return;
    if ('error' in picked) return fail(picked.error);
    setError(undefined);
    keep(picked.uri);
  };
  const submit = async () => {
    if (!document || !selfie || sending.current) return;
    sending.current = true;
    setBusy(true);
    setError(undefined);
    const answer = await answered(
      (signal) => sendAgeCheck({ ...photoForm({ document, selfie }), signal }),
      UPLOAD_LIMIT_MS,
    );
    sending.current = false;
    setBusy(false);
    const status = answer?.response?.status;
    // It is no longer asked for: what the server says now is shown instead.
    if (status === 204 || status === 409) return standing.refresh();
    const result = status === 400 ? 'notAPhoto' : photoResult(status);
    fail(result === 'saved' || result === 'signed-out' ? 'offline' : result);
  };

  return (
    <FormScreen title={t('standing.age.title')} body={t('standing.age.body', { day: day(until) })}>
      <Text variant="strong">{t('standing.age.document')}</Text>
      <Example />
      <Text>{t('standing.age.cover')}</Text>
      <Chosen uri={document} label={t('standing.age.documentChosen')} />
      <View className="flex-row flex-wrap gap-2">
        <Button
          kind="small"
          label={t(document ? 'standing.age.again' : 'photo.camera')}
          disabled={busy}
          onPress={() => void pick('camera', setDocument)}
        />
        <Button
          kind="small"
          label={t('photo.gallery')}
          disabled={busy}
          onPress={() => void pick('gallery', setDocument)}
        />
      </View>
      <Text variant="strong" className="pt-3">
        {t('standing.age.selfie')}
      </Text>
      <Text>{t('standing.age.why')}</Text>
      <Chosen uri={selfie} label={t('standing.age.selfieChosen')} />
      <View className="flex-row flex-wrap gap-2">
        <Button
          kind="small"
          label={t(selfie ? 'standing.age.selfieAgain' : 'standing.age.take')}
          disabled={busy}
          onPress={() => void pick('selfie', setSelfie)}
        />
      </View>
      <Text variant="caption" className="pt-3">
        {t('standing.age.kept')}
      </Text>
      {error && (
        <Text accessibilityLiveRegion="polite" variant="strong">
          {t(`standing.age.error.${error}`)}
        </Text>
      )}
      {error === 'noCamera' && (
        <Button
          kind="secondary"
          label={t('photo.settings')}
          onPress={() => void Linking.openSettings()}
        />
      )}
      <Button
        label={t(busy ? 'standing.sending' : 'standing.age.send')}
        disabled={busy || !document || !selfie}
        onPress={() => void submit()}
      />
      <Button kind="secondary" label={t('standing.age.later')} disabled={busy} onPress={onClose} />
      <SignOut quiet />
    </FormScreen>
  );
}

function useForgotten(uri: string | undefined) {
  useEffect(() => {
    if (uri) return () => forgetPhoto(uri);
  }, [uri]);
}

function Chosen({ uri, label }: { uri: string | undefined; label: string }) {
  if (!uri) return null;
  return (
    <Image
      source={{ uri }}
      accessibilityLabel={label}
      className="h-40 w-full rounded-button"
      resizeMode="contain"
    />
  );
}

/** A made-up document with everything covered but the face and the date of birth. */
function Example() {
  const { t } = useTranslation();
  const covered = 'h-4 rounded-sm bg-text';
  return (
    <View
      accessible
      accessibilityLabel={t('standing.age.example')}
      className="flex-row gap-4 rounded-button border border-text-muted bg-glass-solid p-4"
    >
      <View className="h-24 w-20 items-center justify-end overflow-hidden rounded-md bg-marked">
        <View className="h-9 w-9 rounded-full bg-accent" />
        <View className="mt-1 h-9 w-16 rounded-t-full bg-accent" />
      </View>
      <View className="flex-1 justify-between gap-2">
        <View className={`${covered} w-full`} />
        <View className={`${covered} w-3/4`} />
        <Text variant="small">{t('standing.age.born')}</Text>
        <View className={`${covered} w-1/2`} />
      </View>
    </View>
  );
}
