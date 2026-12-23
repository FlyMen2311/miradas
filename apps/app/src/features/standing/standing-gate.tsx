import type { Measure } from '@miradas/api-client';
import { type ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, BackHandler, View } from 'react-native';
import { DeleteAccountScreen } from '@/features/profile/delete-account-screen';
import { SignOut } from '@/features/profile/sign-out';
import { visibility } from '@/features/visibility/visibility';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { Text } from '@/ui/text';
import { AgeCheckScreen } from './age-check-screen';
import { AppealScreen } from './appeal-screen';
import { MeasureDetails, useDay } from './measure-details';
import { RulesScreen } from './rules-screen';
import { putOff, read, readAnswers, useLater, useStanding } from './standing';
import { noticeOf } from './standing-state';
import { openPage } from './web-pages';

/** What moderation has to tell, over everything else; the app is under it, as it was. */
export function StandingGate({ children }: { children: ReactNode }) {
  const standing = useStanding();
  const later = useLater();
  const notice = standing ? noticeOf(standing, later) : null;
  const restricted = standing !== undefined && standing.state !== 'good';

  useEffect(() => {
    // The server has already hidden them: the phone stops sending where it is and says so.
    if (restricted) void visibility.refresh();
  }, [restricted]);

  let screen: ReactNode = null;
  if (standing && notice) {
    switch (notice.kind) {
      case 'suspended':
        screen = (
          <Suspended
            {...(standing.until ? { until: standing.until } : {})}
            {...(notice.measure ? { measure: notice.measure } : {})}
          />
        );
        break;
      case 'rules':
        screen = <RulesScreen version={notice.version} />;
        break;
      case 'age':
        screen = <AgeCheckScreen until={notice.until} onClose={() => putOff('age')} />;
        break;
      case 'hidden':
        screen = <Hidden sent={notice.sent} />;
        break;
      case 'measure':
        screen = <Told key={notice.measure.id} measure={notice.measure} />;
        break;
      case 'answers':
        screen = <Answers acted={notice.acted} dismissed={notice.dismissed} />;
    }
  }
  const covered = screen !== null;
  return (
    <>
      <View
        className="flex-1"
        accessibilityElementsHidden={covered}
        importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}
      >
        {children}
      </View>
      {covered && (
        <View className="absolute inset-0" accessibilityViewIsModal>
          <LeavesTheApp />
          {screen}
        </View>
      )}
    </>
  );
}

/** Android's back button does not move the app that is underneath; a step on top of this one has its own. */
function LeavesTheApp() {
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      BackHandler.exitApp();
      return true;
    });
    return () => subscription.remove();
  }, []);
  return null;
}

/** Only knowing why, appealing, deleting the account and signing out (FR-009). */
function Suspended({ measure, until }: { measure?: Measure; until?: string }) {
  const { t } = useTranslation();
  const day = useDay();
  const [step, setStep] = useState<'appeal' | 'delete' | null>(null);
  const id = measure?.id;
  const seen = measure?.seen;
  useEffect(() => {
    // It is on the screen: afterwards it is not told again.
    if (id && !seen) void read(id);
  }, [id, seen]);

  if (step === 'appeal' && measure) {
    return <AppealScreen measure={measure.id} onClose={() => setStep(null)} />;
  }
  if (step === 'delete') return <DeleteAccountScreen onKeep={() => setStep(null)} />;
  return (
    <FormScreen
      title={t('standing.suspended.title')}
      body={
        until ? t('standing.suspended.until', { day: day(until) }) : t('standing.suspended.forever')
      }
    >
      {measure && <MeasureDetails measure={measure} />}
      {measure?.appeal === 'possible' && (
        <Button label={t('standing.appeal.action')} onPress={() => setStep('appeal')} />
      )}
      <Button
        kind="secondary"
        label={t('standing.rules.read')}
        onPress={() => void openPage('normas')}
      />
      <SignOut quiet />
      <Button kind="quiet" label={t('profile.delete')} onPress={() => setStep('delete')} />
    </FormScreen>
  );
}

function Hidden({ sent }: { sent: boolean }) {
  const { t } = useTranslation();
  return (
    <FormScreen
      title={t('standing.hidden.title')}
      body={t(sent ? 'standing.hidden.sent' : 'standing.hidden.body')}
    >
      <Text>{t('standing.hidden.meanwhile')}</Text>
      <Button label={t('standing.understood')} onPress={() => putOff('hidden')} />
    </FormScreen>
  );
}

/** A warning, what was taken away or the answer to an appeal: read once (story 2). */
function Told({ measure }: { measure: Measure }) {
  const { t } = useTranslation();
  const [appealing, setAppealing] = useState(false);
  const { busy, failed, run } = useRun();
  if (appealing) return <AppealScreen measure={measure.id} onClose={() => setAppealing(false)} />;
  return (
    <FormScreen
      title={t(`standing.measure.${measure.kind}.title`)}
      body={t(`standing.measure.${measure.kind}.body`)}
    >
      <MeasureDetails measure={measure} />
      {failed && <Failed />}
      <Button
        label={t('standing.understood')}
        disabled={busy}
        onPress={() => void run(() => read(measure.id))}
      />
      {measure.appeal === 'possible' && (
        <Button
          kind="secondary"
          label={t('standing.appeal.action')}
          disabled={busy}
          onPress={() => setAppealing(true)}
        />
      )}
    </FormScreen>
  );
}

/** What came of the own reports, without saying which nor what was done (FR-020). */
function Answers({ acted, dismissed }: { acted: number; dismissed: number }) {
  const { t } = useTranslation();
  const { busy, failed, run } = useRun();
  return (
    <FormScreen title={t('standing.answers.title')} body={t('standing.answers.body')}>
      {acted > 0 && <Text>{t('standing.answers.acted', { count: acted })}</Text>}
      {dismissed > 0 && <Text>{t('standing.answers.dismissed', { count: dismissed })}</Text>}
      {failed && <Failed />}
      <Button
        label={t('standing.understood')}
        disabled={busy}
        onPress={() => void run(readAnswers)}
      />
    </FormScreen>
  );
}

function Failed() {
  const { t } = useTranslation();
  return (
    <Text accessibilityLiveRegion="polite" variant="strong">
      {t('standing.failed')}
    </Text>
  );
}

function useRun() {
  const { t } = useTranslation();
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const run = async (what: () => Promise<boolean>) => {
    setState('busy');
    const kept = await what();
    if (!kept) AccessibilityInfo.announceForAccessibility(t('standing.failed'));
    setState(kept ? 'idle' : 'failed');
  };
  return { busy: state === 'busy', failed: state === 'failed', run };
}
