// The landing page: what the app does, in a calm, quiet layout.
// A server component: it reads the cookie on the server to pick the right button.
import { ArrowRight, FileText, MessageCircleQuestion, Quote } from "lucide-react";
import { cookies } from "next/headers";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { APP_NAME, DESCRIPTION, TAGLINE } from "@/lib/site";

const STEPS = [
  { icon: FileText, title: "Add your documents", text: "Upload a PDF or paste text: policies, manuals, contracts." },
  { icon: MessageCircleQuestion, title: "Ask in plain words", text: "Like “Am I covered for dental?” Follow-ups work too." },
  { icon: Quote, title: "Get a cited answer", text: "Each fact points to the file and page it came from." },
];

export default async function HomePage() {
  const loggedIn = (await cookies()).has("token");

  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-6">
        <span className="text-sm font-medium tracking-tight">{APP_NAME}</span>
        {!loggedIn && (
          <Button asChild variant="ghost" size="sm">
            <Link href="/login">Log in</Link>
          </Button>
        )}
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-6">
        <section className="pt-20 pb-16 text-center sm:pt-28">
          <h1 className="text-4xl font-medium tracking-tight sm:text-5xl">{TAGLINE}</h1>
          <p className="text-muted-foreground mx-auto mt-5 max-w-xl text-base leading-relaxed sm:text-lg">
            {DESCRIPTION}
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            {loggedIn ? (
              <Button asChild size="lg" className="h-11 px-5">
                <Link href="/spaces">
                  Go to your spaces <ArrowRight />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild size="lg" className="h-11 px-5">
                  <Link href="/signup">
                    Try it free <ArrowRight />
                  </Link>
                </Button>
                <Button asChild variant="ghost" size="lg" className="h-11 px-5">
                  <Link href="/login">I have an account</Link>
                </Button>
              </>
            )}
          </div>
          {!loggedIn && (
            <p className="text-muted-foreground/80 mt-4 text-xs">
              Comes with a sample health policy, so you can ask questions straight away.
            </p>
          )}
        </section>

        <ExampleAnswer />

        <section className="grid gap-8 py-20 sm:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, text }) => (
            <div key={title}>
              <Icon className="text-primary size-5 stroke-[1.5]" />
              <h2 className="mt-3 font-medium">{title}</h2>
              <p className="text-muted-foreground mt-1 text-sm leading-relaxed">{text}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="text-muted-foreground/70 mx-auto w-full max-w-5xl px-6 py-8 text-xs">
        Answers come only from your documents and can still be wrong. Check important details in the original.
      </footer>
    </div>
  );
}

/** A static example of a question and a cited answer, so visitors see the idea at a glance. */
function ExampleAnswer() {
  const chip = "bg-accent text-accent-foreground mx-0.5 rounded px-1 text-[10px] font-medium align-[0.15em]";
  return (
    <section aria-label="Example" className="bg-card mx-auto max-w-2xl rounded-2xl border p-6 sm:p-8">
      <div className="bg-secondary ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md px-4 py-2.5 text-[15px]">
        Is my wife covered for dental?
      </div>
      <div className="mt-5 text-[15px] leading-relaxed">
        <p>
          <strong className="font-semibold">It depends.</strong> Your spouse is covered only if the Dental Extra option
          is in your Schedule<span className={chip}>1</span>. Cover is up to $500 per person each year, and fillings
          have a 6-month waiting period<span className={chip}>2</span>.
        </p>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {["health-policy.pdf · p. 2", "health-policy.pdf · p. 3"].map((label) => (
            <span key={label} className="text-muted-foreground inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs">
              <FileText className="size-3" /> {label}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
