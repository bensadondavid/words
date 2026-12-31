import { getCurrentSession } from "./get-current-session";
import { prisma } from "@/lib/database/prisma";

export async function getAdminUserId() {
  const session = await getCurrentSession();
  if (!session) return null;
  const admin = await prisma.user.findFirst({
    where: { id: session.user.id, role: "ADMIN" },
    select: { id: true },
  });
  return admin?.id ?? null;
}
