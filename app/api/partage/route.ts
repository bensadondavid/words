import { createHash } from "node:crypto";
import { prisma } from "@/lib/database/prisma";

// A route handler avoids logging a bearer link as a server action argument.
export async function POST(request: Request) {
  const token = request.headers
    .get("Authorization")
    ?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
  const list = token ? await readShare(token) : null;
  return Response.json(list, {
    status: list ? 200 : 404,
    headers: { "Cache-Control": "private, no-store" },
  });
}

// Keep this public projection separate from private game data (notes and identifiers).
async function readShare(token: string) {
  const share = await prisma.listShare.findUnique({
    where: { digest: createHash("sha256").update(token).digest("hex") },
    select: {
      list: {
        select: {
          name: true,
          language: true,
          words: {
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            select: {
              text: true,
              translationsWords: {
                select: { text: true, language: true },
                orderBy: { createdAt: "asc" },
              },
            },
          },
        },
      },
    },
  });
  return share?.list ?? null;
}

export type SharedList = Awaited<ReturnType<typeof readShare>>;
