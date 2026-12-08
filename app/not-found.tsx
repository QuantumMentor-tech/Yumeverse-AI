import { AppShell } from "@/components/features/app-shell";
import { StatePage } from "@/components/features/state-page";
import { copy } from "@/lib/copy";

export default function NotFoundPage() {
  return (
    <AppShell>
      <StatePage
        badge="404"
        title={copy.states.notFoundTitle}
        description={copy.states.notFoundBody}
        primaryActionLabel={copy.states.notFoundAction}
        primaryActionHref="/"
        secondaryActionLabel="Help & FAQ"
        secondaryActionHref="/help"
      />
    </AppShell>
  );
}
