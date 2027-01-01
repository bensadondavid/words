import type { WordFeedItem } from "../words/types";

// A user-requested, script-free copy. Never cache authenticated HTML or API responses.
export function offlineCards(words: WordFeedItem[]) {
  const escape = (text: string) =>
    text
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  const cards = words
    .map(
      (w) =>
        `<details><summary><bdi>${escape(w.text)}</bdi> · ${escape(w.language)}</summary>${w.translations.map((t) => `<p>${escape(t.language)} · <bdi>${escape(t.text)}</bdi></p>`).join("")}</details>`,
    )
    .join("");
  return `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>Words · Révision</title><style>body{font:1rem system-ui;background:#fbfaf7;color:#241f2b;margin:2rem auto;padding:1rem;max-width:38rem;overflow-wrap:anywhere}summary{cursor:pointer;font:1.5rem Georgia}details{border-top:1px solid;padding:1rem}details[open]{background:#d8ccff}</style><h1>Words · Révision</h1><p>Ouvre chaque mot pour afficher sa traduction. Cette copie hors ligne ne synchronise pas ta progression.</p>${cards}</html>`;
}

export const deckKey = "words.offline.v1";

// Never persist server identifiers, personal notes, account data or review scores.
export function offlineDeck(words: WordFeedItem[]) {
  return words
    .filter((w) => w.translations.length)
    .map((w) => ({
      prompt: w.text,
      language: w.language,
      answers: w.translations.map((t) => t.language + " · " + t.text),
    }));
}

export function forgetDeck() {
  try {
    localStorage.removeItem(deckKey);
  } catch {
    /* Storage may be disabled. */
  }
}

export async function prepareDeck(words: WordFeedItem[]) {
  const cards = offlineDeck(words);
  if (!cards.length || !("serviceWorker" in navigator)) return false;
  const registration = await navigator.serviceWorker.register("/words-sw.js", {
    scope: "/",
  });
  if (!registration.active) {
    const worker = registration.installing ?? registration.waiting;
    if (!worker) return false;
    await new Promise<void>((resolve, reject) => {
      function check() {
        if (worker!.state === "activated") resolve();
        else if (worker!.state === "redundant")
          reject(new Error("Offline installation failed"));
        else return;
        worker!.removeEventListener("statechange", check);
      }
      worker.addEventListener("statechange", check);
      check();
    });
  }
  localStorage.setItem(deckKey, JSON.stringify({ cards, index: 0 }));
  return true;
}
