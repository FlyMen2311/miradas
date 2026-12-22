import { putBirthDate } from '@miradas/api-client';
import { useRouter } from 'expo-router';
import { useEffect, useReducer } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, View } from 'react-native';
import { answered } from '@/features/api/answered';
import { authClient } from '@/features/auth/auth-client';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { Text } from '@/ui/text';
import { TextField } from '@/ui/text-field';
import {
  birthDateReducer,
  birthDateResult,
  initialBirthDate,
  isoDate,
  longDate,
} from './birth-date-state';

export function BirthDateScreen({ onSaved }: { onSaved: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const [state, dispatch] = useReducer(birthDateReducer, initialBirthDate);
  const date = isoDate(state.day, state.month, state.year);
  const message = state.error ? t(`birthDate.error.${state.error}`) : undefined;

  // biome-ignore lint/correctness/useExhaustiveDependencies: one request each time the date is confirmed.
  useEffect(() => {
    if (!state.busy || !date) return;
    let current = true;
    answered((signal) => putBirthDate({ body: { birthDate: date }, signal })).then((answer) => {
      if (!current) return;
      const result = birthDateResult(answer?.response?.status);
      if (result === 'saved') onSaved();
      else if (result === 'underage') {
        // The account no longer exists: show why before the session is forgotten and the welcome takes over.
        router.replace('/registro/no-puedes');
        authClient.signOut();
      } else if (result === 'signed-out') authClient.signOut();
      else dispatch({ type: 'failed', error: result });
    });
    return () => {
      current = false;
    };
  }, [state.busy]);

  useEffect(() => {
    if (message) AccessibilityInfo.announceForAccessibility(message);
  }, [message]);

  if (state.step === 'confirm' && date) {
    return (
      <FormScreen
        title={t('birthDate.confirm.title')}
        body={t('birthDate.confirm.body', { date: longDate(date) })}
      >
        {message && <Text accessibilityLiveRegion="polite">{message}</Text>}
        <Button
          label={t(state.busy ? 'birthDate.confirm.saving' : 'birthDate.confirm.yes')}
          disabled={state.busy}
          onPress={() => dispatch({ type: 'confirm' })}
        />
        <Button
          kind="secondary"
          label={t('birthDate.confirm.no')}
          disabled={state.busy}
          onPress={() => dispatch({ type: 'correct' })}
        />
      </FormScreen>
    );
  }

  return (
    <FormScreen title={t('birthDate.title')} body={t('birthDate.body')}>
      <View className="flex-row gap-3">
        {(['day', 'month', 'year'] as const).map((part) => (
          <View key={part} className={part === 'year' ? 'flex-[2]' : 'flex-1'}>
            <TextField
              label={t(`birthDate.${part}`)}
              value={state[part]}
              onChangeText={(value) => dispatch({ type: part, value })}
              keyboardType="number-pad"
              autoFocus={part === 'day'}
              testID={`birth-${part}`}
            />
          </View>
        ))}
      </View>
      {message && (
        <Text accessibilityLiveRegion="polite" className="font-medium">
          {message}
        </Text>
      )}
      <Button label={t('birthDate.continue')} onPress={() => dispatch({ type: 'continue' })} />
    </FormScreen>
  );
}
