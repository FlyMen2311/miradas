import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useBack } from '@/features/nearby/use-send';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { GlassPanel } from '@/ui/glass-panel';
import { Text } from '@/ui/text';
import { AppealScreen } from './appeal-screen';
import { MeasureDetails, useDay } from './measure-details';
import { useStanding } from './standing';

/** Those of the last 6 months, to appeal one that was only read at the time (FR-015). */
export function MeasuresScreen({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const day = useDay();
  const measures = useStanding()?.measures ?? [];
  const [appealing, setAppealing] = useState<string>();
  useBack(onClose);
  if (appealing) {
    return <AppealScreen measure={appealing} onClose={() => setAppealing(undefined)} />;
  }
  return (
    <FormScreen bare title={t('standing.measures.title')} body={t('standing.measures.body')}>
      {measures.map((measure) => (
        <GlassPanel key={measure.id} className="gap-3 p-5">
          <View className="gap-1">
            <Text variant="heading">{t(`standing.measure.${measure.kind}.title`)}</Text>
            <Text variant="caption">{day(measure.createdAt)}</Text>
          </View>
          <MeasureDetails measure={measure} />
          {measure.appeal === 'possible' && (
            <Button
              kind="secondary"
              label={t('standing.appeal.action')}
              onPress={() => setAppealing(measure.id)}
            />
          )}
        </GlassPanel>
      ))}
      <Button kind="secondary" label={t('standing.back')} onPress={onClose} />
    </FormScreen>
  );
}
