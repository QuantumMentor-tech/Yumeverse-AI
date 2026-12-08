import { StatePage } from "@/components/features/state-page";
import { copy } from "@/lib/copy";

export const metadata = {
  title: "Maintenance — Yumeverse",
  robots: { index: false, follow: false },
};

export default function MaintenancePage() {
  return (
    <StatePage
      badge="Maintenance"
      title={copy.states.maintenanceTitle}
      description={copy.states.maintenanceBody}
      primaryActionLabel={copy.states.maintenanceAction}
      primaryActionHref="/"
      secondaryActionLabel="Staff login"
      secondaryActionHref="/login"
    />
  );
}
