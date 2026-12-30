import { createFileRoute } from "@tanstack/react-router";
import DirectorConsole from "@/components/studio/DirectorConsole";

export const Route = createFileRoute("/_authed/studio/$sessionId")({
  component: StudioPage,
});

function StudioPage() {
  const { sessionId } = Route.useParams();
  return <DirectorConsole sessionId={sessionId} />;
}