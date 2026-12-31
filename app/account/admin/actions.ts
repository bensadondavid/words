"use server";
import { updateTag, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAdminUserId } from "@/lib/auth/admin";
import { prisma } from "@/lib/database/prisma";

const id = z.string().min(1).max(128);
const operation = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("Modifier"),
    id,
    name: z.string().trim().min(1).max(120),
    description: z.string().trim().max(500),
  }),
  z.object({ action: z.enum(["Dépublier", "Republier", "Résoudre"]), id }),
  z.object({
    action: z.literal("Supprimer"),
    id,
    confirm: z.literal("SUPPRIMER"),
  }),
  z.object({
    action: z.literal("Corriger"),
    id,
    wordId: id,
    text: z.string().trim().min(1).max(200),
    note: z.string().trim().max(5000),
    translationId: id,
    answer: z.string().trim().min(1).max(200),
    translationNote: z.string().trim().max(5000),
  }),
]);

export async function manage(data: FormData) {
  const userId = await getAdminUserId();
  if (!userId) redirect("/account/library");
  const parsed = operation.safeParse(Object.fromEntries(data));
  if (!parsed.success) redirect("/account/admin?status=invalid");
  const v = parsed.data;
  try {
    await prisma.$transaction(async (tx) => {
      if (v.action === "Résoudre")
        await tx.report.update({
          where: { id: v.id },
          data: { resolvedAt: new Date() },
        });
      else if (v.action === "Supprimer") {
        // Only archived lists can be removed permanently.
        await tx.officialList.delete({ where: { id: v.id, published: false } });
        await tx.report.deleteMany({ where: { listId: v.id } });
      } else if (v.action === "Corriger") {
        await tx.officialWord.update({
          where: { id: v.wordId, listId: v.id },
          data: { text: v.text, note: v.note || null },
        });
        await tx.officialTranslationWord.update({
          where: { id: v.translationId, wordId: v.wordId },
          data: { text: v.answer, note: v.translationNote || null },
        });
      } else {
        await tx.officialList.update({
          where: { id: v.id },
          data:
            v.action === "Modifier"
              ? { name: v.name, description: v.description || null }
              : { published: v.action === "Republier" },
        });
      }
      await tx.adminEvent.create({
        data: { userId, action: v.action, targetId: v.id },
      });
    });
  } catch {
    redirect("/account/admin?status=failed");
  }
  updateTag("official-catalog");
  for (const path of ["admin", "test", "library", "home"])
    revalidatePath("/account/" + path);
  redirect(
    "/account/admin?status=ok" +
      (v.action === "Corriger" ? "&edit=" + encodeURIComponent(v.id) : ""),
  );
}
