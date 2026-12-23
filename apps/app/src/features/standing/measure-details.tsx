import type { Measure } from '@miradas/api-client';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Text } from '@/ui/text';

export function useDay() {
  const { i18n } = useTranslation();
  return (at: string | number) =>
    new Date(at).toLocaleDateString(i18n.language, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
}

/** Which rule, what was written about it and what came of the appeal. Never who reported, nor where (FR-008). */
export function MeasureDetails({ measure }: { measure: Measure }) {
  const { t } = useTranslation();
  const { rule, note, automatic, appeal, answer } = measure;
  return (
    <>
      <View className="gap-1">
        <Text variant="caption">{t('standing.rule.label')}</Text>
        <Text variant="strong">{t(`standing.rule.${rule}`)}</Text>
      </View>
      {note.length > 0 && <Text>{note}</Text>}
      {automatic && <Text variant="caption">{t('standing.automatic')}</Text>}
      {(appeal === 'waiting' || appeal === 'accepted' || appeal === 'rejected') && (
        <View className="gap-1 rounded-button bg-marked px-4 py-3">
          <Text variant="strong">{t(`standing.appealed.${appeal}`)}</Text>
          {answer && <Text>{answer}</Text>}
        </View>
      )}
    </>
  );
}
