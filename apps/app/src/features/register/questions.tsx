// One screen for each question of sign-up (spec 002, story 3). The profile reuses them to change an answer.
import { type Me, putAgeRange, putProfile, putSeeks } from '@miradas/api-client';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Button } from '@/ui/button';
import { CancelButton } from '@/ui/cancel-button';
import { Choice } from '@/ui/choice';
import { FormScreen } from '@/ui/form-screen';
import { Text } from '@/ui/text';
import { TextField } from '@/ui/text-field';
import { CONSENT_VERSION, GENDERS, type Gender, parseAges, parseName, toggle } from './steps';
import { useSave } from './use-save';

export type QuestionProps = {
  me: Me;
  onSaved: (me: Me) => void;
  submitLabel: string;
  /** In the profile, leaves the answer as it was. Not while it is being sent: it may already be saved. */
  onCancel?: () => void;
};

function Problem({ message }: { message: string | undefined }) {
  if (!message) return null;
  return (
    <Text accessibilityLiveRegion="polite" variant="strong">
      {message}
    </Text>
  );
}

export function NameQuestion({ me, onSaved, submitLabel, onCancel }: QuestionProps) {
  const { t } = useTranslation();
  const [typed, setTyped] = useState(me.name ?? '');
  const [missing, setMissing] = useState(false);
  const { busy, message, save, clear } = useSave(onSaved);

  const submit = () => {
    const name = parseName(typed);
    if (!name) setMissing(true);
    else save((signal) => putProfile({ body: { name }, signal }));
  };

  return (
    <FormScreen title={t('question.name.title')} body={t('question.name.body')}>
      <TextField
        label={t('question.name.label')}
        error={missing ? t('question.name.invalid') : message}
        value={typed}
        onChangeText={(value) => {
          setTyped(value);
          setMissing(false);
          clear();
        }}
        onSubmitEditing={submit}
        autoCapitalize="words"
        autoComplete="given-name"
        autoFocus
        maxLength={60}
        testID="name"
      />
      <Button label={submitLabel} disabled={busy} onPress={submit} />
      {onCancel && <CancelButton disabled={busy} onPress={onCancel} />}
    </FormScreen>
  );
}

export function GenderQuestion({ me, onSaved, submitLabel, onCancel }: QuestionProps) {
  const { t } = useTranslation();
  const [chosen, setChosen] = useState<Gender | undefined>(me.gender);
  const [missing, setMissing] = useState(false);
  const { busy, message, save } = useSave(onSaved);

  const submit = () => {
    if (!chosen) setMissing(true);
    else save((signal) => putProfile({ body: { gender: chosen }, signal }));
  };

  return (
    <FormScreen title={t('question.gender.title')}>
      <View accessibilityRole="radiogroup" className="gap-3">
        {GENDERS.map((gender) => (
          <Choice
            key={gender}
            role="radio"
            label={t(`question.gender.${gender}`)}
            checked={chosen === gender}
            onPress={() => {
              setChosen(gender);
              setMissing(false);
            }}
          />
        ))}
      </View>
      <Problem message={missing ? t('question.gender.missing') : message} />
      <Button label={submitLabel} disabled={busy} onPress={submit} />
      {onCancel && <CancelButton disabled={busy} onPress={onCancel} />}
    </FormScreen>
  );
}

export function SeeksQuestion({ me, onSaved, submitLabel, onCancel }: QuestionProps) {
  const { t } = useTranslation();
  const [chosen, setChosen] = useState<Gender[]>(me.seeks ?? []);
  // Given again each time: a change of the answer is a new consent.
  const [consent, setConsent] = useState(false);
  const [missing, setMissing] = useState<'choice' | 'consent' | null>(null);
  const { busy, message, save } = useSave(onSaved);

  const submit = () => {
    if (chosen.length === 0) setMissing('choice');
    else if (!consent) setMissing('consent');
    else {
      save((signal) =>
        putSeeks({ body: { seeks: chosen, consentVersion: CONSENT_VERSION }, signal }),
      );
    }
  };

  return (
    <FormScreen title={t('question.seeks.title')} body={t('question.seeks.sensitive')}>
      {GENDERS.map((gender) => (
        <Choice
          key={gender}
          label={t(`question.seeks.${gender}`)}
          checked={chosen.includes(gender)}
          onPress={() => {
            setChosen(toggle(chosen, gender, GENDERS));
            setMissing(null);
          }}
        />
      ))}
      {/* Apart from the answers: it is not one more of them. */}
      <View className="pt-5">
        <Choice
          label={t('question.seeks.consent')}
          checked={consent}
          onPress={() => {
            setConsent(!consent);
            setMissing(null);
          }}
        />
      </View>
      <Problem message={missing ? t(`question.seeks.missing.${missing}`) : message} />
      <Button label={submitLabel} disabled={busy} onPress={submit} />
      {onCancel && <CancelButton disabled={busy} onPress={onCancel} />}
    </FormScreen>
  );
}

export function AgeRangeQuestion({ me, onSaved, submitLabel, onCancel }: QuestionProps) {
  const { t } = useTranslation();
  const [min, setMin] = useState(me.ageMin?.toString() ?? '');
  const [max, setMax] = useState(me.ageMax?.toString() ?? '');
  const [invalid, setInvalid] = useState(false);
  const { busy, message, save, clear } = useSave(onSaved);

  const type = (set: (value: string) => void) => (value: string) => {
    set(value.replace(/\D/g, '').slice(0, 2));
    setInvalid(false);
    clear();
  };

  const submit = () => {
    const range = parseAges(min, max);
    if (!range) setInvalid(true);
    else save((signal) => putAgeRange({ body: range, signal }));
  };

  return (
    <FormScreen title={t('question.ageRange.title')} body={t('question.ageRange.body')}>
      <View className="flex-row gap-3">
        <View className="flex-1">
          <TextField
            label={t('question.ageRange.min')}
            value={min}
            onChangeText={type(setMin)}
            keyboardType="number-pad"
            testID="age-min"
          />
        </View>
        <View className="flex-1">
          <TextField
            label={t('question.ageRange.max')}
            value={max}
            onChangeText={type(setMax)}
            keyboardType="number-pad"
            testID="age-max"
          />
        </View>
      </View>
      <Problem message={invalid ? t('question.ageRange.invalid') : message} />
      <Button label={submitLabel} disabled={busy} onPress={submit} />
      {onCancel && <CancelButton disabled={busy} onPress={onCancel} />}
    </FormScreen>
  );
}

export function SecondChanceQuestion({ me, onSaved, submitLabel, onCancel }: QuestionProps) {
  const { t } = useTranslation();
  const [active, setActive] = useState(me.secondChance);
  const { busy, message, save } = useSave(onSaved);

  return (
    <FormScreen title={t('question.secondChance.title')} body={t('question.secondChance.body')}>
      <Choice
        label={t('question.secondChance.activate')}
        checked={active}
        onPress={() => setActive(!active)}
      />
      <Problem message={message} />
      <Button
        label={submitLabel}
        disabled={busy}
        onPress={() => save((signal) => putProfile({ body: { secondChance: active }, signal }))}
      />
      {onCancel && <CancelButton disabled={busy} onPress={onCancel} />}
    </FormScreen>
  );
}
