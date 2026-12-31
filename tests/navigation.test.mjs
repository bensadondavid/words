import assert from "node:assert/strict";
import test from "node:test";

// Run against a local production build to cover routing and rendered HTML.
const origin = process.env.WORDS_TEST_ORIGIN;

test(
  "unknown URLs render the French Words 404 with a way home",
  { skip: !origin },
  async () => {
    const response = await fetch(new URL("/missing-words-page", origin), {
      redirect: "manual",
    });
    assert.equal(response.status, 404);
    const html = await response.text();
    assert.match(html, /<html lang="fr"/);
    assert.match(html, /<h1[^>]*>Page introuvable<\/h1>/);
    assert.match(html, /<a [^>]*href="\/"[^>]*>Retour à l’accueil<\/a>/);
  },
);

test(
  "signed-out navigation redirects before account content streams",
  { skip: !origin },
  async () => {
    const response = await fetch(new URL("/account/home", origin), {
      redirect: "manual",
    });
    assert.equal(response.status, 307);
    assert.equal(
      new URL(response.headers.get("location"), origin).pathname,
      "/login",
    );
  },
);
