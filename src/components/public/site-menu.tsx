"use client";

import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import Link from "next/link";
import { ChevronDown, Menu, X } from "lucide-react";
import { PillarMark } from "@/components/shared/pillar-mark";
import { Button } from "@/components/ui/button";
import { PILLARS } from "@/lib/constants/pillars";

const LINKS = [["The year", "/#year"], ["Who does what", "/#roles"], ["How to join", "/#join"], ["Questions", "/#questions"]] as const;
const item = "inline-flex min-h-11 items-center gap-1 rounded-md px-3 text-sm font-medium text-ink-muted hover:bg-surface-subtle hover:text-ink";

/** Links across the top on a laptop, one menu button on a phone. */
export function SiteMenu() {
  const [open, setOpen] = React.useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <nav aria-label="Main menu" className="hidden items-center lg:flex">
        <Dropdown.Root modal={false}>
          <Dropdown.Trigger className={`${item} group`}>Six pillars<ChevronDown className="h-4 w-4 transition-transform group-data-[state=open]:rotate-180" aria-hidden /></Dropdown.Trigger>
          <Dropdown.Portal>
            <Dropdown.Content align="start" sideOffset={6} className="z-50 w-80 rounded-lg border border-border bg-surface p-1.5 shadow-lg">
              {PILLARS.map((p) => (
                <Dropdown.Item key={p.number} asChild>
                  <Link href={`/pillars/${p.slug}`} className="flex min-h-11 items-center rounded-md px-3 outline-none data-[highlighted]:bg-surface-muted"><PillarMark number={p.number} className="gap-3 font-medium" /></Link>
                </Dropdown.Item>
              ))}
            </Dropdown.Content>
          </Dropdown.Portal>
        </Dropdown.Root>
        {LINKS.map(([label, href]) => <Link key={href} href={href} className={item}>{label}</Link>)}
      </nav>
      <div className="flex items-center gap-1 sm:gap-2">
        <Button asChild variant="ghost" className="hidden sm:inline-flex sm:min-h-11"><Link href="/sign-in">Sign in</Link></Button>
        <Button asChild className="hidden sm:inline-flex sm:min-h-11"><Link href="/register">Register your school</Link></Button>
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Trigger asChild><Button variant="ghost" className="px-3 text-ink sm:min-h-11 lg:hidden"><Menu className="h-5 w-5" aria-hidden />Menu</Button></Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/40" />
            <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col overflow-y-auto bg-surface p-4 shadow-xl focus:outline-none">
              <div className="flex items-center justify-between">
                <Dialog.Title className="px-3 font-display text-lg font-semibold text-ink">Menu</Dialog.Title>
                <Dialog.Close aria-label="Close menu" className="inline-flex h-11 w-11 items-center justify-center rounded-md text-ink hover:bg-surface-muted"><X className="h-5 w-5" aria-hidden /></Dialog.Close>
              </div>
              <nav aria-label="Main menu" className="mt-2 flex-1">
                <p className="px-3 pb-1 text-xs text-ink-muted">Six pillars</p>
                <ul>{PILLARS.map((p) => <li key={p.number}><Link href={`/pillars/${p.slug}`} onClick={close} className="flex min-h-12 items-center rounded-md px-3 hover:bg-surface-subtle"><PillarMark number={p.number} className="gap-3 font-medium" /></Link></li>)}</ul>
                <ul className="mt-3 border-t border-border pt-3">{LINKS.map(([label, href]) => <li key={href}><Link href={href} onClick={close} className="flex min-h-12 items-center rounded-md px-3 text-sm font-medium text-ink hover:bg-surface-subtle">{label}</Link></li>)}</ul>
              </nav>
              <div className="mt-4 grid gap-2">
                <Button asChild size="lg"><Link href="/register" onClick={close}>Register your school</Link></Button>
                <Button asChild size="lg" variant="secondary"><Link href="/sign-in" onClick={close}>Sign in</Link></Button>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    </>
  );
}
