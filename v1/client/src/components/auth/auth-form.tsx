"use client";
// The login and signup form. Both post to the API, which sets the login cookie,
// then we go to /spaces (or back to the page that sent the user to log in).
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { meKey } from "@/hooks/use-me";
import { ApiError, api, errorMessage } from "@/lib/api";
import type { User } from "@/lib/types";

type Mode = "login" | "signup";

export function AuthForm({ mode, next }: { mode: Mode; next?: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const isSignup = mode === "signup";

  const submit = useMutation({
    mutationFn: (fields: Record<string, string>) =>
      api<{ user: User }>(isSignup ? "/auth/signup" : "/auth/login", { method: "POST", body: fields }),
    onSuccess: ({ user }) => {
      queryClient.setQueryData(meKey, user); // we already know who's logged in…
      void queryClient.invalidateQueries({ queryKey: meKey }); // …but /me also has the questions left today
      router.replace(safeNext(next));
      router.refresh();
    },
  });

  // Field errors from the server's validation, e.g. { password: "at least 8 characters" }
  const fieldErrors: Record<string, string> = {};
  if (submit.error instanceof ApiError) {
    for (const d of submit.error.details ?? []) fieldErrors[d.field] ??= d.message;
  }
  const formError = submit.error && Object.keys(fieldErrors).length === 0 ? errorMessage(submit.error) : null;

  const [showNames, setShowNames] = useState(false);

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const fields: Record<string, string> = {};
    for (const [key, value] of data) if (typeof value === "string" && value.trim()) fields[key] = value.trim();
    submit.mutate(fields);
  }

  return (
    <div>
      <h1 className="text-2xl font-medium tracking-tight">{isSignup ? "Create your account" : "Welcome back"}</h1>
      <p className="text-muted-foreground mt-2 text-sm">
        {isSignup ? "You'll get a sample health policy to try right away." : "Log in to your spaces."}
      </p>

      <form onSubmit={onSubmit} className="mt-8 grid gap-4" noValidate>
        <FormField label="Email" name="email" type="email" autoComplete="email" required error={fieldErrors.email} />
        <FormField
          label="Password"
          name="password"
          type="password"
          autoComplete={isSignup ? "new-password" : "current-password"}
          required
          hint={isSignup ? "At least 8 characters." : undefined}
          error={fieldErrors.password}
        />

        {isSignup &&
          (showNames ? (
            <div className="grid grid-cols-2 gap-3">
              <FormField label="First name" name="firstName" autoComplete="given-name" error={fieldErrors.firstName} />
              <FormField label="Last name" name="lastName" autoComplete="family-name" error={fieldErrors.lastName} />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowNames(true)}
              className="text-muted-foreground hover:text-foreground justify-self-start text-xs transition-colors"
            >
              + Add your name (optional)
            </button>
          ))}

        {formError && <p className="text-destructive text-sm">{formError}</p>}

        <Button type="submit" size="lg" className="mt-2 h-10" disabled={submit.isPending}>
          {submit.isPending ? "Just a moment…" : isSignup ? "Create account" : "Log in"}
        </Button>
      </form>

      <p className="text-muted-foreground mt-8 text-center text-sm">
        {isSignup ? "Already have an account? " : "New here? "}
        <Link href={isSignup ? "/login" : "/signup"} className="text-primary hover:underline">
          {isSignup ? "Log in" : "Create an account"}
        </Link>
      </p>
    </div>
  );
}

/** Only follow ?next= to our own pages ("/spaces/…"), never to another site. */
function safeNext(next?: string): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/spaces";
}
