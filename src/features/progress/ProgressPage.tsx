import { usePageTitle } from '../../app/usePageTitle';
import { PhaseNotice } from '../../ui/PhaseNotice';

export function ProgressPage() {
  usePageTitle('Progress');

  return (
    <PhaseNotice
      title="Progress"
      arrival="Phase 5"
      summary="See band trends per criterion and how often you write each week."
    />
  );
}
