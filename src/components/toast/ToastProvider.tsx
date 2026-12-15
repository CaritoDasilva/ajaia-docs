"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import styles from "./toast.module.css";

type Kind = "success" | "error";
type Toast = { id: number; kind: Kind; text: string };
type Api = { success: (text: string) => void; error: (text: string) => void };

const SUCCESS_MS = 4000;

const ApiContext = createContext<Api | null>(null);
const ListContext = createContext<{
  toasts: Toast[];
  dismiss: (id: number) => void;
  inDialog: boolean;
  setInDialog: (value: boolean) => void;
} | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [inDialog, setInDialog] = useState(false);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((toast) => toast.id !== id)), []);

  const api = useMemo<Api>(() => {
    const show = (kind: Kind, text: string) => {
      const id = ++nextId.current;
      // The same message again replaces the old one instead of piling up.
      setToasts((list) => [...list.filter((toast) => toast.text !== text), { id, kind, text }]);
      if (kind === "success") setTimeout(() => dismiss(id), SUCCESS_MS);
    };
    return { success: (text) => show("success", text), error: (text) => show("error", text) };
  }, [dismiss]);

  return (
    <ApiContext.Provider value={api}>
      <ListContext.Provider value={{ toasts, dismiss, inDialog, setInDialog }}>
        {children}
        <ToastViewport />
      </ListContext.Provider>
    </ApiContext.Provider>
  );
}

export function useToast(): Api {
  const api = useContext(ApiContext);
  if (!api) throw new Error("useToast needs a ToastProvider");
  return api;
}

/**
 * Where toasts appear. A modal dialog makes the rest of the page unclickable, so it renders
 * its own viewport with `dialogOpen`, and the toasts move there while the dialog is open.
 */
export function ToastViewport({ dialogOpen }: { dialogOpen?: boolean }) {
  const list = useContext(ListContext);
  if (!list) throw new Error("ToastViewport needs a ToastProvider");
  const { toasts, dismiss, inDialog, setInDialog } = list;

  useEffect(() => {
    if (!dialogOpen) return;
    setInDialog(true);
    return () => setInDialog(false);
  }, [dialogOpen, setInDialog]);

  const visible = dialogOpen === undefined ? !inDialog : dialogOpen;

  return (
    <div className={styles.viewport} aria-live="polite">
      {visible &&
        toasts.map((toast) => (
          <div
            key={toast.id}
            className={`${styles.toast} ${styles[toast.kind]}`}
            role={toast.kind === "error" ? "alert" : undefined}
          >
            <svg className={styles.icon} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={toast.kind === "error" ? "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8v5M12 16.5h.01" : "M5 12.5l4.5 4.5L19 7.5"} />
            </svg>
            <span className={styles.text}>{toast.text}</span>
            <button type="button" className={styles.dismiss} aria-label="Dismiss" onClick={() => dismiss(toast.id)}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
        ))}
    </div>
  );
}
