import { Outlet, createFileRoute } from "@tanstack/react-router";
import AppShell from "@/components/AppShell";

// No account needed: the app opens straight onto the console.
export const Route = createFileRoute("/_authed")({
  ssr: false,
  component: AuthedLayout,
});

function AuthedLayout() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}