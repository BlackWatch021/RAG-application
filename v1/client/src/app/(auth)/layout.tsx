// Shared frame for /login and /signup: the app name, then the form, centred.
// "(auth)" in brackets is a route group: it groups files without adding to the URL.
import Link from "next/link";
import { APP_NAME } from "@/lib/site";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-16">
      <Link href="/" className="text-muted-foreground mb-10 text-sm tracking-wide">
        {APP_NAME}
      </Link>
      <div className="w-full max-w-sm">{children}</div>
    </main>
  );
}
