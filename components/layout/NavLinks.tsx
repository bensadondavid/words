import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Gamepad2, House, Library, List } from "lucide-react";

const sections = [
  ["home", "Accueil", House],
  ["lists", "Listes", List],
  ["test", "Jouer", Gamepad2],
  ["words", "Mots", BookOpen],
  ["library", "Bibliothèque", Library],
] as const;

export function NavLinks() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 flex justify-around border-t bg-background pb-[env(safe-area-inset-bottom)] lg:static lg:gap-6 lg:border-0 lg:pb-0"
    >
      {sections.map(([slug, label, Icon]) => {
        const href = "/account/" + slug;
        const current = pathname === href || pathname.startsWith(href + "/");
        return (
          <Link
            key={slug}
            href={href}
            aria-current={current ? "page" : undefined}
            className="flex min-w-12 flex-col items-center gap-1 border-b-[3px] border-transparent py-2 text-[11px] font-semibold text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:border-[#7552c9] aria-[current=page]:text-foreground lg:flex-row lg:gap-2 lg:text-sm"
          >
            <Icon className="size-5 lg:size-4" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
