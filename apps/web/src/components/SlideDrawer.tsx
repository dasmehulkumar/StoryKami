import { useEffect } from "react";
import { X } from "lucide-react";

interface SlideDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  widthClass?: string;
  children: React.ReactNode;
}

export function SlideDrawer({
  open,
  onClose,
  title,
  subtitle,
  widthClass = "max-w-lg",
  children,
}: SlideDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/30 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
      />
      <aside
        className={`mf-glass relative z-10 flex h-full w-full ${widthClass} flex-col border-l shadow-2xl`}
        style={{ background: "var(--mf-card)", borderColor: "var(--mf-border)" }}
      >
        <div
          className="flex items-start justify-between gap-4 border-b px-6 py-4"
          style={{ borderColor: "var(--mf-border)" }}
        >
          <div>
            <h2 className="font-serif text-lg font-semibold" style={{ color: "var(--mf-ink)" }}>
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs" style={{ color: "var(--mf-muted)" }}>
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 transition hover:opacity-75"
            style={{ color: "var(--mf-muted)" }}
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </aside>
    </div>
  );
}
