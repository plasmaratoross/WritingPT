import { usePageTitle } from '../../app/usePageTitle';
import { PhaseNotice } from '../../ui/PhaseNotice';

export function SettingsPage() {
  usePageTitle('Settings');

  return (
    <PhaseNotice
      title="Settings"
      arrival="Phases 5 and 6"
      summary="Manage writing types, back up or restore your data and check when you last exported a backup. Theme switching already works from the header."
    />
  );
}
