import { useTranslation } from 'react-i18next';
import { PrivatePhoto } from './private-photo';

/** The person's own saved photo. `version` changes when the photo does. */
export function OwnPhoto({ version }: { version: number }) {
  const { t } = useTranslation();
  return (
    <PrivatePhoto
      path={`/me/photo?v=${version}`}
      label={t('photo.own')}
      unseen={t('photo.error.unseen')}
      className="aspect-square w-full rounded-button"
    />
  );
}
