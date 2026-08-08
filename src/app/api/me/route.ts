import { jsonError, jsonOk } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/session";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return jsonError(401, "UNAUTHORIZED", "Not signed in");
  }
  return jsonOk({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  });
}
