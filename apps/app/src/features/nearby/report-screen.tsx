import { report } from '@miradas/api-client';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/ui/button';
import { Choice } from '@/ui/choice';
import { FormScreen } from '@/ui/form-screen';
import { Text } from '@/ui/text';
import { TextField } from '@/ui/text-field';
import { MAX_TEXT, REASONS, type Reason, reportOf } from './report-state';
import type { Someone } from './safety-buttons';
import { useBack, useSend } from './use-send';

/** Reports that person, which also blocks them. What was chosen and written stays if it cannot be sent. */
export function ReportScreen({
  person,
  talked,
  onSent,
  onClose,
}: {
  person: Someone;
  talked: boolean;
  onSent: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [reason, setReason] = useState<Reason>();
  const [text, setText] = useState('');
  const { busy, done, message, send } = useSend({
    gone: t('nearby.gone'),
    failed: t('nearby.failed'),
  });
  useBack(onClose);

  if (done) {
    return (
      <FormScreen title={t('nearby.report.done.title')} body={t('nearby.report.done.body')}>
        <Button label={t('nearby.report.done.action')} onPress={onClose} />
      </FormScreen>
    );
  }

  const body = reportOf(person.ticket, reason, text);
  const submit = async () => {
    if (body && (await send((signal) => report({ body, signal }))) === 'done') onSent();
  };
  return (
    <FormScreen
      title={t('nearby.report.title', { name: person.name })}
      body={t('nearby.report.body')}
    >
      {talked && <Text variant="strong">{t('nearby.report.messages')}</Text>}
      {REASONS.map((option) => (
        <Choice
          key={option}
          role="radio"
          label={t(`nearby.report.reason.${option}`)}
          checked={reason === option}
          onPress={() => setReason(option)}
        />
      ))}
      <TextField
        label={t('nearby.report.text')}
        value={text}
        onChangeText={setText}
        maxLength={MAX_TEXT}
        multiline
        testID="report-text"
      />
      {message && (
        <Text accessibilityLiveRegion="polite" variant="strong">
          {message}
        </Text>
      )}
      <Button
        label={t(busy ? 'nearby.sending' : 'nearby.report.confirm')}
        disabled={busy || !body}
        onPress={submit}
      />
      <Button kind="secondary" label={t('nearby.cancel')} disabled={busy} onPress={onClose} />
    </FormScreen>
  );
}
