import { appealMeasure } from '@miradas/api-client';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo } from 'react-native';
import { ask } from '@/features/chat/chats';
import { useBack } from '@/features/nearby/use-send';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { Text } from '@/ui/text';
import { TextField } from '@/ui/text-field';
import { standing } from './standing';
import { appealOf, MAX_APPEAL } from './standing-state';

/** Once for each measure (story 4). What is written stays if it cannot be sent. */
export function AppealScreen({ measure, onClose }: { measure: string; onClose: () => void }) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'failed' | 'late' | 'done'>('idle');
  const sending = useRef(false);
  useBack(onClose);

  const body = appealOf(text);
  const submit = async () => {
    if (!body || sending.current) return;
    sending.current = true;
    setState('busy');
    const answer = await ask((signal) =>
      appealMeasure({ path: { id: measure }, body: { text: body }, signal }),
    );
    sending.current = false;
    const status = answer?.response?.status;
    const result = status === 204 ? 'done' : status === 409 ? 'late' : 'failed';
    setState(result);
    AccessibilityInfo.announceForAccessibility(t(`standing.appeal.${result}`));
    void standing.refresh();
  };

  if (state === 'done' || state === 'late') {
    return (
      <FormScreen
        title={t(`standing.appeal.${state}`)}
        {...(state === 'done' ? { body: t('standing.appeal.doneBody') } : {})}
      >
        <Button label={t('standing.back')} onPress={onClose} />
      </FormScreen>
    );
  }
  return (
    <FormScreen title={t('standing.appeal.title')} body={t('standing.appeal.body')}>
      <TextField
        label={t('standing.appeal.text')}
        value={text}
        onChangeText={setText}
        maxLength={MAX_APPEAL}
        multiline
        testID="appeal-text"
      />
      {state === 'failed' && (
        <Text accessibilityLiveRegion="polite" variant="strong">
          {t('standing.appeal.failed')}
        </Text>
      )}
      <Button
        label={t(state === 'busy' ? 'standing.sending' : 'standing.appeal.confirm')}
        disabled={state === 'busy' || !body}
        onPress={() => void submit()}
      />
      <Button
        kind="secondary"
        label={t('standing.cancel')}
        disabled={state === 'busy'}
        onPress={onClose}
      />
    </FormScreen>
  );
}
