"use client";

import Link from "next/link";
import { Popover } from "radix-ui";
import { Settings } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { LogOutBtn } from "../ui/logOutBtn";
import { Brand } from "./Brand";
import { NavLinks } from "./NavLinks";

type Profile = { name: string; email: string; image?: string | null };

export function AppHeader({ user }: { user: Profile }) {
  return (
    <header className="sticky top-0 z-30 border-b border-foreground/20 bg-background">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/account/home" className="flex">
          <Brand />
        </Link>
        <NavLinks />
        <Popover.Root>
          <Popover.Trigger aria-label="Mon compte" className="rounded-full">
            <Avatar className="size-10">
              <AvatarImage src={user.image || undefined} alt="" />
              <AvatarFallback className="bg-secondary font-bold">
                {(user.name || user.email).slice(0, 1).toUpperCase()}
              </AvatarFallback>
            </Avatar>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              align="end"
              sideOffset={10}
              className="z-50 grid w-64 rounded-xl border bg-card p-2 shadow-lg"
            >
              <div className="mb-1 border-b p-3">
                <p className="truncate font-semibold">{user.name}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {user.email}
                </p>
              </div>
              <Popover.Close asChild>
                <Link
                  href="/account/parametres"
                  className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium hover:bg-muted"
                >
                  <Settings size={16} />
                  Paramètres
                </Link>
              </Popover.Close>
              <LogOutBtn />
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </div>
    </header>
  );
}
