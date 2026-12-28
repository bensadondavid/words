"use client";

import { authClient } from "@/lib/auth/auth-client";
import { Input } from "@/components/ui/input";
import { Suspense, useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";

export default function ResetPassword() {
  return (
    <Suspense fallback={<ResetPasswordFallback />}>
      <ResetPasswordContent />
    </Suspense>
  );
}

function ResetPasswordFallback() {
  return <p role="status">Chargement…</p>;
}

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setConfirmPassword("");
      return toast.error("Les mots de passe ne correspondent pas");
    }
    if (!token) {
      return toast.error("Lien invalide ou expiré");
    }
    try {
      setIsLoading(true);
      const result = await authClient.resetPassword({
        newPassword: password,
        token,
      });
      if (result.error) return toast.error(result.error.message);
      toast.success("Mot de passe mis à jour !");
      router.push("/login");
    } catch {
      toast.error("Une erreur est survenue");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {!token ? (
        <div className="space-y-4">
          <h1>Lien invalide</h1>
          <p className="text-muted-foreground text-sm font-normal">
            Ce lien de réinitialisation est invalide ou a expiré.
          </p>
          <Link
            href="/forgot-password"
            className="inline-block mt-4 text-sm text-zinc-900 font-medium hover:underline underline-offset-4 transition-colors"
          >
            Demander un nouveau lien
          </Link>
        </div>
      ) : (
        <>
          <div className="mb-8">
            <h1>Nouveau mot de passe</h1>
            <p className="text-muted-foreground text-sm mt-1.5 font-normal">
              Choisissez un mot de passe d&apos;au moins 8 caractères.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="new-password">Nouveau mot de passe</label>
              <div className="relative">
                <Input
                  id="new-password"
                  autoComplete="new-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="8 caractères minimum"
                  className="pr-12"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-0 grid size-11 place-items-center top-1/2 -translate-y-1/2 text-muted-foreground hover:text-zinc-700 transition-colors"
                  aria-label={
                    showPassword
                      ? "Masquer le mot de passe"
                      : "Afficher le mot de passe"
                  }
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="confirm">Confirmation</label>
              <div className="relative">
                <Input
                  id="confirm"
                  autoComplete="new-password"
                  type={showConfirm ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="pr-12"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  className="absolute right-0 grid size-11 place-items-center top-1/2 -translate-y-1/2 text-muted-foreground hover:text-zinc-700 transition-colors"
                  aria-label={
                    showConfirm
                      ? "Masquer le mot de passe"
                      : "Afficher le mot de passe"
                  }
                >
                  {showConfirm ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              className="w-full h-12 mt-1 bg-primary hover:bg-primary/90 text-white text-[15px] font-medium rounded-lg transition-colors"
              disabled={isLoading}
            >
              {isLoading ? "Mise à jour…" : "Réinitialiser"}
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
