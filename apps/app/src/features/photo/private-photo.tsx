import { useEffect, useState } from 'react';
import { Image } from 'react-native';
import { authClient } from '@/features/auth/auth-client';
import { Text } from '@/ui/text';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

/** A photo the server only gives with the person's session. Another `path` is another photo. */
export function PrivatePhoto({
  path,
  label,
  unseen,
  className,
}: {
  path: string;
  label: string;
  /** What to say if it cannot be shown. */
  unseen: string;
  className: string;
}) {
  const [cookie, setCookie] = useState<string>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    authClient.getCookie().then(setCookie);
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: another photo is another try.
  useEffect(() => setFailed(false), [path]);

  if (!cookie) return null;
  if (failed) return <Text variant="muted">{unseen}</Text>;
  return (
    <Image
      source={{ uri: `${API_URL}/v1${path}`, headers: { cookie }, cache: 'reload' }}
      onError={() => setFailed(true)}
      accessibilityLabel={label}
      className={className}
      resizeMode="cover"
    />
  );
}
