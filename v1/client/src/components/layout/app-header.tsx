"use client";
// The thin bar at the top of every logged-in page: app name (or a back link), an optional
// middle part (e.g. the space name), and the user menu on the right.
import { Check, LogOut, Monitor, Moon, Sun } from "lucide-react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAccent } from "@/hooks/use-accent";
import { displayName, useLogout, useMe } from "@/hooks/use-me";
import { ACCENTS } from "@/lib/accents";
import { APP_NAME } from "@/lib/site";

export function AppHeader({ children }: { children?: React.ReactNode }) {
  return (
    <header className="bg-background/80 sticky top-0 z-20 border-b backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:px-6">
        <Link href="/spaces" className="text-sm font-medium tracking-tight">
          {APP_NAME}
        </Link>
        <div className="flex min-w-0 flex-1 items-center gap-2">{children}</div>
        <UserMenu />
      </div>
    </header>
  );
}

function UserMenu() {
  const { data: user } = useMe();
  const logout = useLogout();
  const { theme, setTheme } = useTheme();
  const { accent, setAccent } = useAccent();
  if (!user) return <div className="size-8" />;

  const name = displayName(user);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full" aria-label="Account menu">
          <span className="bg-accent text-accent-foreground flex size-8 items-center justify-center rounded-full text-sm">
            {name[0]?.toUpperCase()}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <div className="text-sm">{name}</div>
          <div className="text-muted-foreground truncate text-xs">{user.email}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-muted-foreground text-xs font-normal">Theme</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={theme ?? "system"} onValueChange={setTheme}>
          <DropdownMenuRadioItem value="system">
            <Monitor className="size-4" /> Device
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="light">
            <Sun className="size-4" /> Light
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark">
            <Moon className="size-4" /> Dark
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-muted-foreground text-xs font-normal">Colour</DropdownMenuLabel>
        <div role="radiogroup" aria-label="Colour" className="flex gap-1.5 px-2 pb-2">
          {ACCENTS.map((a) => (
            <DropdownMenuItem
              key={a.id}
              role="radio"
              aria-checked={accent === a.id}
              aria-label={a.label}
              title={a.label}
              // preventDefault keeps the menu open, so colours can be compared
              onSelect={(e) => {
                e.preventDefault();
                setAccent(a.id);
              }}
              className="ring-offset-popover focus:ring-ring/60 flex size-7 items-center justify-center rounded-full p-0 focus:ring-2 focus:ring-offset-2"
              style={{ backgroundColor: a.swatch }}
            >
              {accent === a.id && <Check className="size-3.5 text-white" />}
            </DropdownMenuItem>
          ))}
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => logout.mutate()}>
          <LogOut className="size-4" /> Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
