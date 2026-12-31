"use client";

import { useEffect, useRef, useState } from "react";
import type { SharedList } from "@/app/api/partage/route";
import { Brand } from "@/components/layout/Brand";
import { SpeakButton } from "@/components/ui/speak-button";
import { QuickReview } from "@/components/pages/QuickReview";

export default function SharedPage() {
  const [list, setList] = useState<SharedList>();
  const [loading, setLoading] = useState(false);
  const version = useRef(0);
  async function more() {
    if (!list || loading || list.nextCursor === null) return;
    const request = version.current;
    setLoading(true);
    try {
      const response = await fetch("/api/partage?cursor=" + list.nextCursor, {
        method: "POST",
        headers: { Authorization: "Bearer " + window.location.hash.slice(1) },
        cache: "no-store",
      });
      const page: SharedList = response.ok ? await response.json() : null;
      if (request === version.current)
        setList(
          page ? { ...page, words: [...list.words, ...page.words] } : null,
        );
    } catch {
      if (request === version.current) setList(null);
    } finally {
      if (request === version.current) setLoading(false);
    }
  }
  useEffect(() => {
    const generation = version;
    function load() {
      const request = ++generation.current;
      setLoading(false);
      setList(undefined);
      const token = window.location.hash.slice(1);
      if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
        setList(null);
        return;
      }
      fetch("/api/partage", {
        method: "POST",
        headers: { Authorization: "Bearer " + token },
        cache: "no-store",
      })
        .then((response) => (response.ok ? response.json() : null))
        .then((result: SharedList) => {
          if (request === generation.current) setList(result);
        })
        .catch(() => {
          if (request === generation.current) setList(null);
        });
    }
    load();
    window.addEventListener("hashchange", load);
    return () => {
      generation.current++;
      window.removeEventListener("hashchange", load);
    };
  }, []);
  return (
    <main className="workspace mx-auto w-full max-w-2xl px-5 py-8">
      <Brand />
      {list ? (
        <>
          <p className="mt-10 text-sm">Liste partagée · Lecture seule</p>
          <h1 className="mt-2 mb-6">{list.name}</h1>
          <QuickReview
            words={list.words
              .filter((w) => w.translationsWords.length)
              .map((w) => ({
                text: w.text,
                language: list.language,
                translationsWords: w.translationsWords.map((t, i) => ({
                  ...t,
                  id: String(i),
                })),
              }))}
          />
          <p className="mt-8 mb-3">
            {list.words.length} mot{list.words.length > 1 ? "s" : ""} ·{" "}
            {list.language}
          </p>
          {list.words.map((w, i) => (
            <article className="border-t py-4 wrap-anywhere" key={i}>
              <h2 className="flex items-center gap-2 font-serif text-3xl">
                <bdi>{w.text}</bdi>
                <SpeakButton text={w.text} language={list.language} />
              </h2>
              {w.translationsWords.map((t) => (
                <p key={t.language} className="flex items-center gap-2 text-sm">
                  {t.language} · <bdi>{t.text}</bdi>
                  <SpeakButton text={t.text} language={t.language} />
                </p>
              ))}
            </article>
          ))}
          {list.nextCursor !== null && (
            <button
              className="my-4 underline"
              disabled={loading}
              onClick={more}
            >
              {loading ? "Chargement…" : "Afficher plus de mots"}
            </button>
          )}
        </>
      ) : (
        <p role="status" className="mt-10">
          {list === undefined
            ? "Chargement…"
            : "Lien invalide, désactivé ou indisponible."}
        </p>
      )}
    </main>
  );
}
