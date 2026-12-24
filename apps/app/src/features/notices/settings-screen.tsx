import { getNoticeSettings, type NoticeSettings, putNoticeSettings } from '@miradas/api-client';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, AppState, Linking } from 'react-native';
import { answered } from '@/features/api/answered';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { GlassPanel } from '@/ui/glass-panel';
import { Text } from '@/ui/text';
import { Toggle } from '@/ui/toggle';
import type { Permission } from './notice';
import { askPermission, readPermission, register, setAsked } from './phone';

const KINDS = ['looks', 'messages', 'coincidences'] as const;

/** What each person wants to hear of with the app closed (FR-011). Each switch is saved as it is touched. */
export function NoticeSettingsScreen({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const [settings, setSettings] = useState<NoticeSettings | null>();
  const [permission, setPermission] = useState<Permission>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setSettings(undefined);
    const answer = await answered((signal) => getNoticeSettings({ signal }));
    setSettings(answer?.data ?? null);
  }, []);
  useEffect(() => void load(), [load]);

  useEffect(() => {
    const read = () => void readPermission().then(setPermission, () => setPermission(undefined));
    read();
    // Back from the phone's settings.
    const subscription = AppState.addEventListener('change', (now) => {
      if (now === 'active') read();
    });
    return () => subscription.remove();
  }, []);

  const change = async (kind: (typeof KINDS)[number]) => {
    if (!settings || busy) return;
    const next = { ...settings, [kind]: !settings[kind] };
    setBusy(true);
    setFailed(false);
    setSettings(next);
    const answer = await answered((signal) => putNoticeSettings({ body: next, signal }));
    setBusy(false);
    if (answer?.response?.ok) return;
    setSettings(settings);
    setFailed(true);
    AccessibilityInfo.announceForAccessibility(t('notices.failed'));
  };

  const allow = async () => {
    await setAsked();
    const now = await askPermission();
    setPermission(now);
    if (now === 'allowed') void register();
  };

  return (
    <FormScreen bare title={t('notices.title')} body={t('notices.body')}>
      {permission !== undefined && permission !== 'allowed' && (
        <GlassPanel className="gap-3 p-5">
          <Text variant="strong">{t('notices.blocked')}</Text>
          <Text variant="muted">{t('notices.ask.private')}</Text>
          <Text variant="muted">{t('notices.ask.who')}</Text>
          <Button
            label={t(permission === 'ask' ? 'notices.allow' : 'notices.settings')}
            onPress={() => (permission === 'ask' ? void allow() : void Linking.openSettings())}
          />
        </GlassPanel>
      )}
      {settings === null && (
        <>
          <Text variant="strong">{t('notices.unread')}</Text>
          <Button label={t('notices.again')} onPress={() => void load()} />
        </>
      )}
      {settings && (
        <GlassPanel className="px-5 py-2">
          {KINDS.map((kind, place) => (
            <Toggle
              key={kind}
              first={place === 0}
              label={t(`notices.${kind}`)}
              hint={t(`notices.${kind}Hint`)}
              on={settings[kind]}
              onPress={() => void change(kind)}
            />
          ))}
        </GlassPanel>
      )}
      {failed && (
        <Text accessibilityLiveRegion="polite" variant="strong">
          {t('notices.failed')}
        </Text>
      )}
      <Button kind="secondary" label={t('notices.close')} onPress={onClose} />
    </FormScreen>
  );
}
