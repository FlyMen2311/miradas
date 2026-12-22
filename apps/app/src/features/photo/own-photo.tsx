import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image } from 'react-native';
import { authClient } from '@/features/auth/auth-client';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

/** The saved photo, which the server only gives with the person's session. `version` changes when the photo does. */
export function OwnPhoto({ version }: { version: number }) {
  const { t } = useTranslation();
  const [cookie, setCookie] = useState<string>();

  useEffect(() => {
    authClient.getCookie().then(setCookie);
  }, []);

  if (!cookie) return null;
  return (
    <Image
      source={{ uri: `${API_URL}/v1/me/photo?v=${version}`, headers: { cookie }, cache: 'reload' }}
      accessibilityLabel={t('photo.own')}
      className="aspect-square w-full rounded-button"
      resizeMode="cover"
    />
  );
}
