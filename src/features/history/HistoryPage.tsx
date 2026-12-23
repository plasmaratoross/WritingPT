import { usePageTitle } from '../../app/usePageTitle';
import { PhaseNotice } from '../../ui/PhaseNotice';

export function HistoryPage() {
  usePageTitle('History');

  return (
    <PhaseNotice
      title="History"
      arrival="Phase 4"
      summary="Every attempt and score is kept here so you can compare drafts and re-score old work."
    />
  );
}
