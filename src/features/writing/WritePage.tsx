import { useParams } from 'react-router-dom';
import { usePageTitle } from '../../app/usePageTitle';
import { PhaseNotice } from '../../ui/PhaseNotice';

export function WritePage() {
  usePageTitle('Write');
  const { attemptId } = useParams<'attemptId'>();

  return (
    <PhaseNotice
      title="Writing workspace"
      arrival="Phase 3"
      summary="Write against a countdown or count-up timer with live counting, outline notes and autosave."
    >
      <p className="route-param">
        Attempt from the route: <code>{attemptId ?? 'unknown'}</code>
      </p>
    </PhaseNotice>
  );
}
