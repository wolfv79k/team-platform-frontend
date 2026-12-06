"use client"

import Link from "next/link"
import { useState } from "react"
import { Menu, X } from "lucide-react"
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/shared/components/ui/sheet"
import { sections } from "@/shared/lib/site-sections"

export function GuestMenu({ signedIn }: { signedIn: boolean }) {
  const [open, setOpen] = useState(false)

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger className="icon-btn guest-menu-trigger" aria-label="Открыть меню">
        <Menu size={20} aria-hidden="true" />
      </SheetTrigger>
      <SheetContent showCloseButton={false} className="overflow-y-auto p-4">
        <div className="flex items-center justify-between gap-4">
          <SheetTitle>Разделы</SheetTitle>
          <SheetClose
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg hover:bg-accent"
            aria-label="Закрыть меню"
          >
            <X size={20} aria-hidden="true" />
          </SheetClose>
        </div>
        <nav aria-label="Разделы" className="grid gap-1">
          {sections.map(({ href, label, Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              className="flex min-h-11 items-center gap-3 rounded-lg px-3 hover:bg-accent"
            >
              <Icon size={18} strokeWidth={1.65} aria-hidden="true" />
              {label}
            </Link>
          ))}
          {!signedIn && (
            <Link
              href="/register"
              onClick={() => setOpen(false)}
              className="flex min-h-11 items-center rounded-lg px-3 font-medium text-primary hover:bg-accent min-[480px]:hidden"
            >
              Создать профиль
            </Link>
          )}
        </nav>
      </SheetContent>
    </Sheet>
  )
}
