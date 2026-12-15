"use client";

import { useEffect, useState } from "react";
import IosAppSignIn from "./IosAppSignIn";

/**
 * Discord refuses to show its login inside a frame, and the CLS session
 * cookie (SameSite=Lax) is not sent to a page framed by another site (the CAS
 * homepage embeds CLS) — so inside a frame nobody can sign in. When framed,
 * replace the sign-in form with a link that opens `path` in a new tab, where
 * the login works; otherwise render the normal form unchanged.
 * Installed iPhone app (home-screen, `navigator.standalone`): the Discord
 * login cannot hand its cookie back into the app — sign in by code instead
 * (IosAppSignIn, v2.81.3).
 */
export default function FrameAwareSignIn({
  children,
  path,
  label,
  className,
}: {
  children: React.ReactNode;
  /** Page to open in the new tab; default = the current page. */
  path?: string;
  label: string;
  className?: string;
}) {
  const [framed, setFramed] = useState(false);
  const [iosApp, setIosApp] = useState(false);
  useEffect(() => {
    setIosApp((window.navigator as Navigator & { standalone?: boolean }).standalone === true);
    try {
      setFramed(window.self !== window.top);
    } catch {
      setFramed(true); // cross-origin parent: access throws -> framed
    }
  }, []);
  if (iosApp) return <IosAppSignIn className={className} />;
  if (!framed) return <>{children}</>;
  const href = new URL(path ?? window.location.pathname + window.location.search, window.location.origin).toString();
  return (
    <a href={href} target="_blank" rel="noopener" className={className}>
      {label} ↗
    </a>
  );
}
