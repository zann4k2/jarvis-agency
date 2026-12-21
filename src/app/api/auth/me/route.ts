import { getSessionUser } from "@/lib/auth";
import { error, json } from "@/lib/http";
import { loadWorkspace } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return error("Sign in required.", 401);
  const data = await loadWorkspace(user.workspaceId);
  if (!data) return error("Workspace missing.", 404);
  return json({
    user: {
      email: user.email,
      displayName: user.displayName,
      isOwner: user.isOwner,
    },
    ...data,
  });
}
