import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

type NotebookProps = {
  title: string;
  language: string;
  translations: string[];
  count: number;
  href: string;
  children?: React.ReactNode;
};

export function Notebook({
  title,
  language,
  translations,
  count,
  href,
  children,
}: NotebookProps) {
  return (
    <article className="notebook relative flex min-w-0 flex-col rounded-r-xl border border-black/15 pl-5">
      <Link href={href} className="group block flex-1 px-5 pt-5 pb-6">
        <div className="flex items-center justify-between gap-3 text-xs font-semibold">
          <span className="break-words capitalize">
            {language} → {translations.join(", ")}
          </span>
          <ArrowUpRight className="size-5 shrink-0 transition-transform group-hover:translate-x-1" />
        </div>
        <h2 className="mt-6 border-t border-current/30 pt-3 font-serif text-4xl leading-tight wrap-anywhere">
          {title}
        </h2>
        <p className="mt-2 text-sm">
          {count} mot{count > 1 ? "s" : ""}
        </p>
      </Link>
      {children}
    </article>
  );
}
