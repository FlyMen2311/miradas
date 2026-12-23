import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PhotoScreen } from '@/features/photo/photo-screen';
import { Button } from '@/ui/button';
import { BirthDateScreen } from './birth-date-screen';
import { MeScreen } from './me-screen';
import {
  AgeRangeQuestion,
  GenderQuestion,
  NameQuestion,
  SecondChanceQuestion,
  SeeksQuestion,
} from './questions';
import { nextStep } from './steps';

const QUESTIONS = {
  name: NameQuestion,
  gender: GenderQuestion,
  seeks: SeeksQuestion,
  ageRange: AgeRangeQuestion,
  secondChance: SecondChanceQuestion,
};

/** Where a signed-in person lands: the question sign-up is at, according to what the server already has,
 * or «Cerca» once the account is complete. */
export function RegisterScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [secondChanceSeen, setSecondChanceSeen] = useState(false);

  return (
    <MeScreen>
      {(me, { replace, reload }) => {
        const step = nextStep(me, secondChanceSeen);
        if (step === 'birthDate') return <BirthDateScreen onSaved={reload} />;
        if (step === 'photo') {
          return (
            <PhotoScreen me={me} onSaved={replace}>
              {/* The answers can be looked over and changed before the last step. */}
              <Button
                kind="secondary"
                label={t('profile.open')}
                onPress={() => router.push('/perfil')}
              />
            </PhotoScreen>
          );
        }
        if (step === 'done') return <Redirect href="/cerca" />;
        const Question = QUESTIONS[step];
        return (
          <Question
            key={step}
            me={me}
            submitLabel={t('question.continue')}
            onSaved={(saved) => {
              if (step === 'secondChance') setSecondChanceSeen(true);
              replace(saved);
            }}
          />
        );
      }}
    </MeScreen>
  );
}
