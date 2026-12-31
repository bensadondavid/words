"use server";
import { revalidatePath } from "next/cache";
import { getCurrentSession } from "@/lib/auth/get-current-session";
import { prisma } from "@/lib/database/prisma";

export async function setFavorite(id: string, favorite: boolean) {
  const session = await getCurrentSession();
  if (
    !session ||
    typeof id !== "string" ||
    id.length > 128 ||
    typeof favorite !== "boolean"
  )
    return false;
  const result = await prisma.word.updateMany({
    where: { id, list: { userId: session.user.id } },
    data: { favorite },
  });
  revalidatePath("/account/words");
  return result.count === 1;
}

export async function updateGoal(data: FormData) {
  const session = await getCurrentSession();
  const goal = Number(data.get("goal"));
  if (!session || !Number.isInteger(goal) || goal < 1 || goal > 500) return;
  await prisma.user.update({
    where: { id: session.user.id },
    data: { dailyGoal: goal },
    select: { id: true },
  });
  revalidatePath("/account/home");
}
