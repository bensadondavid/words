"use client";

import { authClient } from "@/lib/auth/auth-client";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";

export default function SignUp() {
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    password: "",
    email: "",
  });
  const [confirmationPassword, setConfirmationPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState("");
  const [isResendingVerification, setIsResendingVerification] = useState(false);

  const handleResendVerification = async () => {
    setIsResendingVerification(true);
    try {
      const result = await authClient.sendVerificationEmail({
        email: verificationEmail,
        callbackURL: "/account/home",
      });
      if (result.error) return toast.error(result.error.message);
      toast.success(
        "Si ce compte attend une vérification, un email vient d’être envoyé.",
      );
    } catch {
      toast.error("Impossible de renvoyer l’email de vérification.");
    } finally {
      setIsResendingVerification(false);
    }
  };

  const handleGoogle = async () => {
    try {
      setIsGoogleLoading(true);
      await authClient.signIn.social({
        provider: "google",
        callbackURL: "/account/home",
      });
    } catch {
      toast.error("Erreur avec Google");
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (formData.password !== confirmationPassword) {
      setConfirmationPassword("");
      setFormData((prev) => ({ ...prev, password: "" }));
      return toast.error("Les mots de passe ne correspondent pas");
    }
    try {
      setIsLoading(true);
      const result = await authClient.signUp.email({
        email: formData.email,
        password: formData.password,
        name: `${formData.firstName} ${formData.lastName}`.trim(),
      });
      if (result.error) return toast.error(result.error.message);
      setVerificationEmail(formData.email);
      toast.success("Vérifie ton email pour continuer.");
    } catch {
      toast.error("Une erreur est survenue");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <div className="mb-8">
        <h1>Créer un compte</h1>
        <p className="text-muted-foreground text-sm mt-1.5 font-normal">
          Commencez à enrichir votre vocabulaire.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="given-name">Prénom</label>
            <Input
              id="given-name"
              autoComplete="given-name"
              type="text"
              name="firstName"
              value={formData.firstName}
              placeholder="Camille"
              onChange={handleChange}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="family-name">Nom</label>
            <Input
              id="family-name"
              autoComplete="family-name"
              type="text"
              name="lastName"
              value={formData.lastName}
              placeholder="Martin"
              onChange={handleChange}
              required
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="email">Adresse e-mail</label>
          <Input
            id="email"
            autoComplete="email"
            type="email"
            name="email"
            value={formData.email}
            placeholder="vous@exemple.fr"
            onChange={handleChange}
            required
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="new-password">Mot de passe</label>
          <div className="relative">
            <Input
              id="new-password"
              autoComplete="new-password"
              type={showPassword ? "text" : "password"}
              name="password"
              value={formData.password}
              placeholder="8 caractères minimum"
              onChange={handleChange}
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
              name="passwordConfirmation"
              value={confirmationPassword}
              onChange={(e) => setConfirmationPassword(e.target.value)}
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
          className="w-full h-12 mt-2 bg-primary hover:bg-primary/90 text-white text-[15px] font-medium rounded-lg transition-colors"
          disabled={isLoading}
        >
          {isLoading ? "Création…" : "Créer mon compte"}
        </Button>
      </form>

      {verificationEmail && (
        <button
          type="button"
          onClick={handleResendVerification}
          disabled={isResendingVerification}
          className="mt-3 text-sm text-zinc-700 underline underline-offset-4 disabled:opacity-60"
        >
          {isResendingVerification
            ? "Envoi…"
            : "Renvoyer l’email de vérification"}
        </button>
      )}

      <div className="flex items-center gap-3 my-6">
        <div className="flex-1 h-px bg-zinc-200" />
        <span className="text-xs text-muted-foreground font-medium">ou</span>
        <div className="flex-1 h-px bg-zinc-200" />
      </div>

      <button
        onClick={handleGoogle}
        disabled={isGoogleLoading}
        className="w-full h-12 flex items-center justify-center gap-3 bg-white border border-zinc-200 rounded-lg text-zinc-700 text-[15px] font-medium hover:bg-zinc-50 hover:border-zinc-300 transition-colors disabled:opacity-60"
      >
        <svg width="18" height="18" viewBox="0 0 24 24">
          <path
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            fill="#4285F4"
          />
          <path
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            fill="#34A853"
          />
          <path
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
            fill="#FBBC05"
          />
          <path
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            fill="#EA4335"
          />
        </svg>
        {isGoogleLoading ? "Redirection…" : "Continuer avec Google"}
      </button>

      <p className="text-center text-sm text-muted-foreground mt-7">
        Déjà un compte ?{" "}
        <Link
          href="/login"
          className="text-zinc-900 font-medium hover:underline underline-offset-4 transition-colors"
        >
          Se connecter
        </Link>
      </p>
    </>
  );
}
