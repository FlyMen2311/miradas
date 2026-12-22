import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image } from 'react-native';
import { authClient } from '@/features/auth/auth-client';
import { Text } from '@/ui/text';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

/** The saved photo, which the server only gives with the person's session. `version` changes when the photo does. */
export function OwnPhoto({ version }: { version: number }) {
  const { t } = useTranslation();
  const [cookie, setCookie] = useState<string>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    authClient.getCookie().then(setCookie);
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: another photo is another try.
  useEffect(() => setFailed(false), [version]);

  if (!cookie) return null;
  if (failed) return <Text variant="muted">{t('photo.error.unseen')}</Text>;
  return (
    <Image
      source={{ uri: `${API_URL}/v1/me/photo?v=${version}`, headers: { cookie }, cache: 'reload' }}
      onError={() => setFailed(true)}
      accessibilityLabel={t('photo.own')}
      className="aspect-square w-full rounded-button"
      resizeMode="cover"
    />
  );
}
