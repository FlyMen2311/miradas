import type { LucideIcon } from 'lucide-react-native';
import Camera from 'lucide-react-native/icons/camera';
import Heart from 'lucide-react-native/icons/heart';
import MapPinOff from 'lucide-react-native/icons/map-pin-off';
import UserRoundCheck from 'lucide-react-native/icons/user-round-check';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { SignOut } from '@/features/profile/sign-out';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { Icon } from '@/ui/icon';
import { Text } from '@/ui/text';
import { accept } from './standing';
import { openPage } from './web-pages';

const RULES: ['adult' | 'photo' | 'respect' | 'follow', LucideIcon][] = [
  ['adult', UserRoundCheck],
  ['photo', Camera],
  ['respect', Heart],
  ['follow', MapPinOff],
];

/** The rules, before publishing anything and again when they change (FR-019). */
export function RulesScreen({ version }: { version: number }) {
  const { t } = useTranslation();
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const submit = async () => {
    setState('busy');
    setState((await accept(version)) ? 'idle' : 'failed');
  };
  return (
    <FormScreen title={t('standing.rules.title')} body={t('standing.rules.body')}>
      {RULES.map(([rule, icon]) => (
        <View key={rule} className="flex-row items-center gap-3 py-1">
          <View className="h-touch w-touch items-center justify-center rounded-full bg-marked">
            <Icon of={icon} />
          </View>
          <Text className="flex-1">{t(`standing.rules.${rule}`)}</Text>
        </View>
      ))}
      <Button
        kind="quiet"
        label={t('standing.rules.read')}
        onPress={() => void openPage('normas')}
      />
      {state === 'failed' && (
        <Text accessibilityLiveRegion="polite" variant="strong">
          {t('standing.failed')}
        </Text>
      )}
      <Button
        label={t('standing.rules.accept')}
        disabled={state === 'busy'}
        onPress={() => void submit()}
      />
      <SignOut quiet />
    </FormScreen>
  );
}
