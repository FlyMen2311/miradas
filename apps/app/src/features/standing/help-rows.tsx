import type { LucideIcon } from 'lucide-react-native';
import Bell from 'lucide-react-native/icons/bell';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import IdCard from 'lucide-react-native/icons/id-card';
import KeyRound from 'lucide-react-native/icons/key-round';
import Mail from 'lucide-react-native/icons/mail';
import Scale from 'lucide-react-native/icons/scale';
import ShieldCheck from 'lucide-react-native/icons/shield-check';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GlassPanel } from '@/ui/glass-panel';
import { Icon } from '@/ui/icon';
import { Springy } from '@/ui/springy';
import { Text } from '@/ui/text';
import { standing, useStanding } from './standing';
import { openPage, type WebPage } from './web-pages';

type Row = 'notices' | 'age' | 'measures' | 'rules' | 'contact' | 'moderation';

/** The rules and where to complain, for everyone; the rest, only for whom it concerns (FR-018). */
export function HelpRows({
  onNotices,
  onMeasures,
  onCode,
}: {
  onNotices: () => void;
  onMeasures: () => void;
  onCode: () => void;
}) {
  const { t } = useTranslation();
  const own = useStanding();
  const [unopened, setUnopened] = useState(false);
  const open = async (page: WebPage) => setUnopened(!(await openPage(page)));
  const all: [Row, boolean, LucideIcon, () => void][] = [
    ['notices', true, Bell, onNotices],
    ['age', own?.ageCheck?.state === 'asked', IdCard, () => standing.bringBack()],
    ['measures', (own?.measures.length ?? 0) > 0, Scale, onMeasures],
    ['rules', true, ShieldCheck, () => void open('normas')],
    ['contact', true, Mail, () => void open('contacto')],
    ['moderation', own?.moderates === true, KeyRound, onCode],
  ];
  const rows = all.filter(([, shown]) => shown);
  return (
    <GlassPanel className="px-5 py-2">
      {rows.map(([row, , icon, press], index) => (
        <Springy
          key={row}
          accessibilityLabel={t(`standing.help.${row}`)}
          className={`min-h-button flex-row items-center gap-3 py-3 ${index > 0 ? 'border-t border-glass-border' : ''}`}
          onPress={press}
        >
          <Icon of={icon} />
          <Text variant="strong" className="flex-1">
            {t(`standing.help.${row}`)}
          </Text>
          <Icon of={ChevronRight} colour="--color-text-muted" />
        </Springy>
      ))}
      {unopened && (
        <Text accessibilityLiveRegion="polite" variant="strong" className="py-3">
          {t('standing.help.unopened')}
        </Text>
      )}
    </GlassPanel>
  );
}
