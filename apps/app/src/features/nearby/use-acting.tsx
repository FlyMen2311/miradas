import { type ReactElement, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo } from 'react-native';
import { BlockScreen } from './block-screen';
import { ReportScreen } from './report-screen';
import type { Someone } from './safety-buttons';

/**
 * Blocking and reporting, one tap away wherever there is another person (principle II). While `screen` is there, it
 * takes the place of the one that asked for it.
 */
export function useActing(onGone: (person: Someone) => void) {
  const { t } = useTranslation();
  // Kept apart from the lists: they may leave them while they are being reported.
  const [acting, setActing] = useState<{
    what: 'block' | 'report';
    person: Someone;
    talked?: boolean;
  }>();
  const close = useCallback(() => setActing(undefined), []);

  let screen: ReactElement | null = null;
  if (acting?.what === 'block') {
    screen = (
      <BlockScreen
        person={acting.person}
        onClose={close}
        onBlocked={() => {
          onGone(acting.person);
          AccessibilityInfo.announceForAccessibility(t('nearby.block.done'));
          close();
        }}
      />
    );
  } else if (acting) {
    screen = (
      <ReportScreen
        person={acting.person}
        talked={acting.talked === true}
        onClose={close}
        onSent={() => onGone(acting.person)}
      />
    );
  }
  return {
    screen,
    block: (person: Someone) => setActing({ what: 'block', person }),
    /** `talked`: they have written to each other, and that goes with the report. */
    report: (person: Someone, talked = false) => setActing({ what: 'report', person, talked }),
  };
}
