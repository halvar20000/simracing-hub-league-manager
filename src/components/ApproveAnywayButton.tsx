"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { approveRegistration } from "@/lib/actions/admin-registrations";

/**
 * Roster: a driver who is not on the CAS Discord cannot be approved with the
 * normal button. The admin can still do it on purpose (e.g. the DM cannot
 * reach him but he is already invited in iRacing) - after a confirmation.
 */
export default function ApproveAnywayButton({
  registrationId,
  driverName,
  reason,
}: {
  registrationId: string;
  driverName: string;
  reason: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function onClick() {
    if (
      !window.confirm(
        `Approve ${driverName} anyway?\n\nThe driver ${reason}. Being on the CAS Discord is normally required, and Discord DMs / the driver role will not reach him.`
      )
    )
      return;
    setBusy(true);
    try {
      await approveRegistration(registrationId, true);
    } finally {
      router.refresh();
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className="rounded border border-amber-700/70 bg-amber-950/30 px-2 py-1 text-xs text-amber-200 hover:bg-amber-900/40 disabled:opacity-50"
      title={`The driver ${reason}. Click to approve anyway (asks first).`}
    >
      {busy ? "Approving…" : "Approve anyway ⚠"}
    </button>
  );
}
