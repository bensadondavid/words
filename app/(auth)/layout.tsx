import Image from "next/image";
import { Brand } from "@/components/layout/Brand";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="grid min-h-dvh max-lg:grid-rows-[auto_1fr] bg-card lg:grid-cols-2">
      <aside className="flex items-center justify-between bg-secondary px-6 lg:sticky lg:top-0 lg:h-dvh lg:flex-col lg:justify-center lg:px-10">
        <div className="lg:absolute lg:top-10 lg:left-12">
          <Brand />
        </div>
        <Image
          src="/reader.svg"
          alt=""
          width={540}
          height={425}
          unoptimized
          className="mt-2 w-24 lg:mt-0 lg:max-h-[50dvh] lg:w-[min(38vw,555px)]"
        />
        <p className="mt-7 hidden text-center font-serif text-[clamp(2.75rem,4.2vw,5rem)] leading-none tracking-tight lg:block">
          Cinq mots <em>par jour.</em>
        </p>
      </aside>
      <div className="auth flex items-start justify-center px-6 py-8 sm:px-10 lg:items-center lg:py-12">
        <div className="w-full max-w-[400px]">{children}</div>
      </div>
    </main>
  );
}
