"use client";

/** A submit button that asks first. */
export default function ConfirmSubmit({ ask, className, children }: { ask: string; className?: string; children: React.ReactNode }) {
  return (
    <button type="submit" className={className} onClick={(e) => { if (!window.confirm(ask)) e.preventDefault(); }}>
      {children}
    </button>
  );
}
