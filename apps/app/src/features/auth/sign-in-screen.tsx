import { useEffect, useReducer } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo } from 'react-native';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { Text } from '@/ui/text';
import { TextField } from '@/ui/text-field';
import { authClient } from './auth-client';
import { askGoogle, hasGoogle } from './google';
import {
  initialSignIn,
  type SignInEvent,
  type SignInState,
  signInReducer,
  toFailure,
  waitText,
} from './sign-in-state';
import { withGoogle } from './with-google';

type ServerError = { status?: number; code?: string; retryAfter?: number } | null;

async function send(state: SignInState): Promise<{ error: ServerError }> {
  const { step, busy, email, code, join } = state;
  if (step === 'code' && busy === 'verifying') {
    const answer = await authClient.signIn.emailOtp({ email, otp: code });
    // The person is in already. If this fails, Google asks for the code again the next time.
    if (!answer.error && join) {
      void authClient.linkSocial({ provider: 'google', idToken: { token: join } }).catch(() => {});
    }
    return answer;
  }
  return authClient.emailOtp.sendVerificationOtp({ email, type: 'sign-in' });
}

async function enterWithGoogle(): Promise<SignInEvent> {
  const result = await withGoogle({
    ask: askGoogle,
    signIn: (token) => authClient.signIn.social({ provider: 'google', idToken: { token } }),
    sessionChanged: () => authClient.$store.notify('$sessionSignal'),
  });
  return typeof result === 'string' ? { type: result } : { type: 'failed', failure: result };
}

async function request(state: SignInState): Promise<SignInEvent> {
  if (state.busy === 'google') return enterWithGoogle();
  const { error } = await send(state);
  return error ? { type: 'failed', failure: toFailure(error) } : { type: 'done' };
}

export function SignInScreen() {
  const { t } = useTranslation();
  const [state, dispatch] = useReducer(signInReducer, initialSignIn);

  // biome-ignore lint/correctness/useExhaustiveDependencies: one request each time `busy` starts; typing changes nothing while it lasts.
  useEffect(() => {
    if (!state.busy) return;
    let current = true;
    request(state).then(
      (event) => {
        if (current) dispatch(event);
      },
      () => {
        if (current) dispatch({ type: 'failed', failure: { kind: 'offline' } });
      },
    );
    return () => {
      current = false;
    };
  }, [state.busy]);

  const { error } = state;
  let message = error ? t(`signIn.error.${error.kind}`) : undefined;
  if (error?.kind === 'tooMany' && error.retryAfter !== undefined) {
    const { unit, count } = waitText(error.retryAfter);
    message = t(`signIn.error.wait.${unit}`, { count });
  }

  useEffect(() => {
    if (message) AccessibilityInfo.announceForAccessibility(message);
  }, [message]);

  const submit = () => dispatch({ type: 'submit' });

  if (state.step === 'email') {
    return (
      <FormScreen title={t('signIn.email.title')} body={t('signIn.email.body')}>
        <TextField
          label={t('signIn.email.label')}
          error={message}
          value={state.email}
          onChangeText={(value) => dispatch({ type: 'email', value })}
          onSubmitEditing={submit}
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          autoFocus
          keyboardType="email-address"
          textContentType="emailAddress"
          returnKeyType="send"
        />
        <Button
          label={t(state.busy === 'sending' ? 'signIn.email.sending' : 'signIn.email.send')}
          disabled={state.busy !== null}
          onPress={submit}
        />
        {error?.kind === 'tooMany' && (
          <Button
            kind="secondary"
            label={t('signIn.email.haveCode')}
            onPress={() => dispatch({ type: 'haveCode' })}
          />
        )}
        {hasGoogle && (
          <Button
            kind="secondary"
            label={t(state.busy === 'google' ? 'signIn.google.opening' : 'signIn.google.enter')}
            disabled={state.busy !== null}
            onPress={() => dispatch({ type: 'google' })}
          />
        )}
      </FormScreen>
    );
  }

  return (
    <FormScreen title={t('signIn.code.title')} body={t('signIn.code.body', { email: state.email })}>
      <TextField
        label={t('signIn.code.label')}
        error={message}
        value={state.code}
        onChangeText={(value) => dispatch({ type: 'code', value })}
        onSubmitEditing={submit}
        autoComplete="one-time-code"
        autoFocus
        keyboardType="number-pad"
        textContentType="oneTimeCode"
      />
      {state.resent && <Text accessibilityLiveRegion="polite">{t('signIn.code.resent')}</Text>}
      <Button
        label={t(state.busy === 'verifying' ? 'signIn.code.checking' : 'signIn.code.enter')}
        disabled={state.busy !== null}
        onPress={submit}
      />
      <Button
        kind="secondary"
        label={t(state.busy === 'sending' ? 'signIn.email.sending' : 'signIn.code.resend')}
        disabled={state.busy !== null}
        onPress={() => dispatch({ type: 'resend' })}
      />
      <Button
        kind="secondary"
        label={t('signIn.code.changeEmail')}
        disabled={state.busy !== null}
        onPress={() => dispatch({ type: 'changeEmail' })}
      />
    </FormScreen>
  );
}
