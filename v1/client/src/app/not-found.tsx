import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-24 text-center">
      <p className="text-muted-foreground text-sm">404</p>
      <h1 className="mt-2 text-xl font-medium">This page doesn&apos;t exist</h1>
      <Button asChild variant="outline" className="mt-8">
        <Link href="/">Go home</Link>
      </Button>
    </main>
  );
}
