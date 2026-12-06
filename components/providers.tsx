"use client";
import { ThemeProvider } from "next-themes";
import { useEffect, useState } from "react";

export function Providers({ children }: { children: React.ReactNode }) {
  const [waiting, setWaiting] = useState<ServiceWorker>();
  useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" ||
      !("serviceWorker" in navigator)
    )
      return;
    const service = navigator.serviceWorker;
    let active = true,
      previouslyControlled = !!service.controller;
    function changed() {
      if (previouslyControlled) location.reload();
      previouslyControlled = !!service.controller;
    }
    service.addEventListener("controllerchange", changed);
    const abort = new AbortController();
    service
      .register("/sw.js", { updateViaCache: "none" })
      .then((reg) => {
        if (!active) return;
        const show = () => {
          if (reg.waiting && service.controller) setWaiting(reg.waiting);
        };
        show();
        function track() {
          const installing = reg.installing;
          installing?.addEventListener("statechange", show, {
            signal: abort.signal,
          });
        }
        track();
        reg.addEventListener("updatefound", track, { signal: abort.signal });
        window.addEventListener(
          "online",
          () => void reg.update().catch(() => {}),
          { signal: abort.signal },
        );
      })
      .catch(() => {});
    document.addEventListener(
      "click",
      (event) => {
        if (
          navigator.onLine ||
          event.defaultPrevented ||
          event.button !== 0 ||
          event.ctrlKey ||
          event.metaKey ||
          event.altKey ||
          event.shiftKey
        )
          return;
        const link = (event.target as Element | null)?.closest?.(
          "a[href]",
        ) as HTMLAnchorElement | null;
        if (
          !link ||
          link.origin !== location.origin ||
          link.target ||
          link.hasAttribute("download") ||
          link.hash
        )
          return;
        event.preventDefault();
        location.assign(link.href);
      },
      { capture: true, signal: abort.signal },
    );
    return () => {
      active = false;
      abort.abort();
      service.removeEventListener("controllerchange", changed);
    };
  }, []);
  return (
    <ThemeProvider
      attribute="data-theme"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      {waiting && (
        <aside className="release-notice" role="status">
          <span>
            An app update is ready. Download any open results before reloading.
          </span>
          <button
            className="button primary small"
            onClick={() => waiting.postMessage("ACTIVATE_RELEASE")}
          >
            Update and reload
          </button>
        </aside>
      )}
      {children}
    </ThemeProvider>
  );
}
