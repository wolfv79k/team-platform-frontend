"use client"

import { useEffect, useRef } from "react"

const warning = "У вас есть несохранённые изменения. Покинуть страницу?"

export function useUnsavedChanges(dirty: boolean) {
  const allowLeave = useRef(false)

  useEffect(() => {
    if (!dirty) return
    allowLeave.current = false

    function beforeUnload(event: BeforeUnloadEvent) {
      if (allowLeave.current) return
      event.preventDefault()
      event.returnValue = ""
    }

    function confirmLeave(event: Event) {
      if (allowLeave.current || window.confirm(warning)) {
        allowLeave.current = true
        // A cancelled or failed navigation must not disable later warnings.
        window.setTimeout(() => { allowLeave.current = false }, 0)
        return
      }
      event.preventDefault()
      event.stopImmediatePropagation()
    }

    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) return
      const link = event.target.closest<HTMLAnchorElement>("a[href]")
      if (link) {
        if (link.download || (link.target && link.target !== "_self")) return
        const destination = new URL(link.href, window.location.href)
        if (destination.origin === window.location.origin && destination.pathname === window.location.pathname && destination.search === window.location.search) return
        // External navigations receive the browser's beforeunload warning.
        if (destination.origin === window.location.origin) confirmLeave(event)
      } else if (event.target.closest("[data-leaves-page]")) {
        confirmLeave(event)
      }
    }

    function onSubmit(event: SubmitEvent) {
      const form = event.target
      if (form instanceof HTMLFormElement && form.dataset.leavesPage !== undefined) confirmLeave(event)
    }

    window.addEventListener("beforeunload", beforeUnload)
    document.addEventListener("click", onClick, true)
    document.addEventListener("submit", onSubmit, true)
    return () => {
      window.removeEventListener("beforeunload", beforeUnload)
      document.removeEventListener("click", onClick, true)
      document.removeEventListener("submit", onSubmit, true)
    }
  }, [dirty])

}
