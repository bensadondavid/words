import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminUserId } from "@/lib/auth/admin";
import { prisma } from "@/lib/database/prisma";
import { Button } from "@/components/ui/button";
import { manage } from "./actions";

const input = "w-full rounded-lg border bg-card px-3 py-2 text-sm";
const block = "space-y-4 border-t border-foreground py-6";
const title = "font-serif text-3xl";

export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const admin = await getAdminUserId();
  if (!admin) notFound();
  const params = await searchParams;
  const param = (key: string) =>
    typeof params[key] === "string" ? params[key].trim().slice(0, 128) : "";
  const q = param("q"),
    preview = param("preview"),
    edit = param("edit"),
    status = param("status");
  const page = Math.max(
    0,
    Math.min(10000, Number.parseInt(param("page")) || 0),
  );
  const since = new Date(new Date().getTime() - 7 * 86400000);
  const [users, active, stats, found, lists, counts, reports, events] =
    await Promise.all([
      prisma.user.count(),
      prisma.$queryRaw<
        { n: number }[]
      >`SELECT count(distinct "userId")::int AS n FROM "StudyRound" WHERE "updatedAt">=${since}`,
      prisma.studyRound.aggregate({
        where: { updatedAt: { gte: since } },
        _count: true,
        _sum: { attempted: true },
      }),
      q
        ? prisma.user.findMany({
            where: {
              OR: [
                { email: { contains: q, mode: "insensitive" } },
                { name: { contains: q, mode: "insensitive" } },
              ],
            },
            select: {
              name: true,
              email: true,
              role: true,
              _count: { select: { lists: true, rounds: true } },
            },
            take: 20,
          })
        : [],
      prisma.officialList.findMany({
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          name: true,
          description: true,
          published: true,
          _count: { select: { words: true } },
        },
      }),
      prisma.studyRound.groupBy({
        by: ["listId"],
        where: { official: true, listId: { not: null } },
        _count: true,
      }),
      prisma.report.findMany({
        where: { resolvedAt: null },
        orderBy: { createdAt: "asc" },
        take: 30,
      }),
      prisma.adminEvent.findMany({
        orderBy: { createdAt: "desc" },
        take: 20,
        include: { user: { select: { name: true } } },
      }),
    ]);
  const source = preview
    ? await prisma.list.findFirst({
        where: { userId: admin, id: preview },
        select: {
          name: true,
          translationLists: { select: { language: true, note: true } },
          words: {
            skip: page * 25,
            take: 26,
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            include: { translationsWords: true },
          },
        },
      })
    : null;
  const selected = lists.find((l) => l.id === edit);
  const words = selected
    ? await prisma.officialWord.findMany({
        where: { listId: edit },
        skip: page * 25,
        take: 26,
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        include: { translations: true },
      })
    : [];
  const affected =
    selected && !selected.published
      ? await prisma.review.count({
          where: { officialTranslation: { word: { listId: edit } } },
        })
      : 0;
  const usage = new Map(counts.map((c) => [c.listId, c._count]));
  const nav = (key: string, value: string, more: boolean) => (
    <div className="flex gap-4 underline">
      {page > 0 && (
        <Link
          href={{
            pathname: "/account/admin",
            query: { [key]: value, page: page - 1 },
          }}
        >
          Précédent
        </Link>
      )}
      {more && (
        <Link
          href={{
            pathname: "/account/admin",
            query: { [key]: value, page: page + 1 },
          }}
        >
          Suivant
        </Link>
      )}
    </div>
  );
  return (
    <section className="mx-auto max-w-5xl px-5 py-7 wrap-anywhere">
      <Link href="/account/library" className="underline">
        Bibliothèque
      </Link>
      <h1 className="my-6">Administration</h1>
      {status && (
        <p role="status">
          {status === "ok"
            ? "Modification enregistrée."
            : "Action impossible. Vérifie les champs et l’état de la liste."}
        </p>
      )}
      {source && (
        <section className={block}>
          <h2 className={title}>Aperçu · {source.name}</h2>
          <p>Les notes seront visibles par les membres.</p>
          {source.translationLists.map((t) => (
            <p key={t.language}>
              {t.language} · {t.note}
            </p>
          ))}
          {source.words.slice(0, 25).map((w) => (
            <div key={w.id}>
              <strong>{w.text}</strong> {w.note}
              {w.translationsWords.map((t) => (
                <p key={t.id}>
                  {t.language} · {t.text} · {t.note}
                </p>
              ))}
            </div>
          ))}
          {nav("preview", preview, source.words.length > 25)}
        </section>
      )}
      {selected && (
        <section className={block}>
          <h2 className={title}>{selected.name}</h2>
          <form action={manage} className="space-y-2">
            <input type="hidden" name="id" value={edit} />
            <input
              required
              aria-label="Nom"
              className={input}
              name="name"
              defaultValue={selected.name}
              maxLength={120}
            />
            <textarea
              aria-label="Description"
              className={input}
              name="description"
              defaultValue={selected.description ?? ""}
              maxLength={500}
            />
            <Button name="action" value="Modifier">
              Modifier
            </Button>
          </form>
          {!selected.published && (
            <details>
              <summary>Suppression définitive</summary>
              <form action={manage} className="space-y-2">
                <p>
                  Cette action supprimera {selected._count.words} mots, leurs
                  traductions, les signalements et {affected} révisions. Saisis
                  SUPPRIMER pour confirmer.
                </p>
                <input type="hidden" name="id" value={edit} />
                <input
                  className={input}
                  name="confirm"
                  required
                  pattern="SUPPRIMER"
                  aria-label="Confirmation"
                />
                <Button variant="destructive" name="action" value="Supprimer">
                  Supprimer définitivement
                </Button>
              </form>
            </details>
          )}
          {words.slice(0, 25).map((w) => (
            <details key={w.id}>
              <summary>{w.text}</summary>
              {w.translations.map((t) => (
                <form className="my-3 space-y-2" action={manage} key={t.id}>
                  <input type="hidden" name="id" value={edit} />
                  <input type="hidden" name="wordId" value={w.id} />
                  <input type="hidden" name="translationId" value={t.id} />
                  <label>
                    {w.language}
                    <input
                      className={input}
                      required
                      name="text"
                      defaultValue={w.text}
                    />
                  </label>
                  <label>
                    Note
                    <input
                      className={input}
                      name="note"
                      defaultValue={w.note ?? ""}
                    />
                  </label>
                  <label>
                    {t.language}
                    <input
                      className={input}
                      required
                      name="answer"
                      defaultValue={t.text}
                    />
                  </label>
                  <label>
                    Note de traduction
                    <input
                      className={input}
                      name="translationNote"
                      defaultValue={t.note ?? ""}
                    />
                  </label>
                  <Button name="action" value="Corriger">
                    Corriger
                  </Button>
                </form>
              ))}
            </details>
          ))}
          {nav("edit", edit, words.length > 25)}
        </section>
      )}
      <section className={block}>
        <h2 className={title}>Activité sur 7 jours</h2>
        <p>
          {users} inscrits · {active[0].n} apprenants actifs · {stats._count}{" "}
          séances mises à jour · {stats._sum.attempted ?? 0} réponses dans ces
          séances
        </p>
        <form className="flex gap-2">
          <input
            className={input}
            name="q"
            aria-label="Nom ou e-mail"
            placeholder="Nom ou e-mail"
            defaultValue={q}
            required
          />
          <Button>Rechercher</Button>
        </form>
        {q && !found.length && <p>Aucun résultat.</p>}
        {found.map((u) => (
          <p key={u.email}>
            {u.name} · {u.email} · {u.role} · {u._count.lists} listes ·{" "}
            {u._count.rounds} séances
          </p>
        ))}
      </section>
      <section className={block}>
        <h2 className={title}>Listes officielles</h2>
        {lists.map((l) => (
          <form
            className="flex flex-wrap items-center justify-between gap-2"
            action={manage}
            key={l.id}
          >
            <input type="hidden" name="id" value={l.id} />
            <Link className="underline" href={{ query: { edit: l.id } }}>
              {l.name} · {l._count.words} mots · {usage.get(l.id) ?? 0} séances{" "}
              {l.published ? "" : "· Hors ligne"}
            </Link>
            <Button
              variant="outline"
              name="action"
              value={l.published ? "Dépublier" : "Republier"}
            >
              {l.published ? "Dépublier" : "Republier"}
            </Button>
          </form>
        ))}
      </section>
      <section className={block}>
        <h2 className={title}>Signalements ouverts</h2>
        {!reports.length && <p>Aucun signalement.</p>}
        {reports.map((r) => (
          <form key={r.id} action={manage}>
            <input type="hidden" name="id" value={r.id} />
            <Link className="underline" href={{ query: { edit: r.listId } }}>
              {lists.find((l) => l.id === r.listId)?.name}
            </Link>
            <p>{r.reason}</p>
            <Button name="action" value="Résoudre">
              Résoudre
            </Button>
          </form>
        ))}
      </section>
      <section className={block}>
        <h2 className={title}>Dernières actions</h2>
        {events.map((e) => (
          <p key={e.id}>
            {e.createdAt.toLocaleString("fr-FR", {
              timeZone: "Asia/Jerusalem",
            })}{" "}
            · {e.user?.name} · {e.action} · {e.targetId}
          </p>
        ))}
      </section>
    </section>
  );
}
