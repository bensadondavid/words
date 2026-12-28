"use server";

import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/database/prisma";
import { getCurrentSession } from "@/lib/auth/get-current-session";

function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

const changeSchema = z.object({
  listId: z.string().min(1).max(128),
  operation: z.enum(["create", "replace", "revoke"]),
});

export async function changeShare(input: unknown) {
  const session = await getCurrentSession();
  const parsed = changeSchema.safeParse(input);
  if (!session || !parsed.success) return { error: "Action non autorisée." };
  const { listId, operation } = parsed.data;
  const owned = await prisma.list.findFirst({
    where: { id: listId, userId: session.user.id },
    select: { id: true },
  });
  if (!owned) return { error: "Liste introuvable." };

  const token = randomBytes(32).toString("base64url");
  if (operation === "revoke") {
    await prisma.listShare.deleteMany({ where: { listId } });
  } else {
    const data = { digest: digest(token), createdAt: new Date() };
    const result =
      operation === "create"
        ? await prisma.listShare.createMany({
            data: [{ listId, ...data }],
            skipDuplicates: true,
          })
        : await prisma.listShare.updateMany({ where: { listId }, data });
    if (!result.count)
      return { error: "Le partage a changé. Rechargez la page." };
  }
  revalidatePath("/account/lists/" + listId);
  return { token: operation === "revoke" ? null : token };
}
