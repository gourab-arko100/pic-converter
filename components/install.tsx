"use client";
import { useEffect, useState } from "react";
import { Download } from "lucide-react";
type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};
export function Install() {
  const [event, setEvent] = useState<InstallPrompt>();
  useEffect(() => {
    const offer = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallPrompt);
    };
    const clear = () => setEvent(undefined);
    window.addEventListener("beforeinstallprompt", offer);
    window.addEventListener("appinstalled", clear);
    return () => {
      window.removeEventListener("beforeinstallprompt", offer);
      window.removeEventListener("appinstalled", clear);
    };
  }, []);
  if (!event) return null;
  return (
    <button
      className="button small secondary"
      onClick={() => {
        void event
          .prompt()
          .then(() => event.userChoice)
          .finally(() => setEvent(undefined));
      }}
    >
      <Download size={14} /> Install
    </button>
  );
}
