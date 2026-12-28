"use client";

import { authClient } from "@/lib/auth/auth-client";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import Link from "next/link";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      setIsLoading(true);
      const result = await authClient.requestPasswordReset({
        email,
        redirectTo: "/reset-password",
      });
      if (result.error) return toast.error(result.error.message);
      setSent(true);
    } catch {
      toast.error("Une erreur est survenue");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {sent ? (
        <div className="space-y-4">
          <div className="w-12 h-12 rounded-full bg-zinc-900 flex items-center justify-center mb-6">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="white"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.61 3.41 2 2 0 0 1 3.6 1h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.56a16 16 0 0 0 6 6l.92-.92a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 21.73 16z" />
            </svg>
          </div>
          <h1>Email envoyé</h1>
          <p className="text-muted-foreground text-sm font-normal">
            Si un compte existe pour{" "}
            <span className="text-zinc-700 font-medium">{email}</span>, vous
            recevrez un lien pour réinitialiser votre mot de passe.
          </p>
          <p className="text-muted-foreground text-sm pt-2">
            Vérifiez aussi vos spams.
          </p>
          <Link
            href="/login"
            className="inline-block mt-4 text-sm text-zinc-900 font-medium hover:underline underline-offset-4 transition-colors"
          >
            ← Retour à la connexion
          </Link>
        </div>
      ) : (
        <>
          <div className="mb-8">
            <h1>Mot de passe oublié</h1>
            <p className="text-muted-foreground text-sm mt-1.5 font-normal">
              Entrez votre email pour recevoir un lien de réinitialisation.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="email">Adresse e-mail</label>
              <Input
                id="email"
                autoComplete="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vous@exemple.fr"
                required
              />
            </div>

            <Button
              type="submit"
              className="w-full h-12 mt-1 bg-primary hover:bg-primary/90 text-white text-[15px] font-medium rounded-lg transition-colors"
              disabled={isLoading}
            >
              {isLoading ? "Envoi…" : "Envoyer le lien"}
            </Button>
          </form>

          <p className="text-center text-sm text-muted-foreground mt-7">
            <Link
              href="/login"
              className="text-zinc-900 font-medium hover:underline underline-offset-4 transition-colors"
            >
              ← Retour à la connexion
            </Link>
          </p>
        </>
      )}
    </>
  );
}
