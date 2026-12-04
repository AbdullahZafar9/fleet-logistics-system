"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, MapPin, Play, XCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field } from "@/components/shared/form-field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { SessionRole } from "@/lib/jwt";

type TripActionsProps = {
  tripId: string;
  status: string;
  role: SessionRole;
  currentLat: number;
  currentLng: number;
};

export function TripActions({ tripId, status, role, currentLat, currentLng }: TripActionsProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
  const [pingOpen, setPingOpen] = useState(false);
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [proofNotes, setProofNotes] = useState("");
  const [lat, setLat] = useState(String(currentLat));
  const [lng, setLng] = useState(String(currentLng));
  const [speed, setSpeed] = useState("55");

  const canManage = role === "ADMIN" || role === "DISPATCHER";

  async function changeStatus(next: "IN_PROGRESS" | "COMPLETED" | "CANCELLED") {
    setBusy(true);
    try {
      const response = await fetch(`/api/trips/${tripId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: next,
          recipientName: recipientName || null,
          recipientPhone: recipientPhone || null,
          proofNotes: proofNotes || null,
        }),
      });
      const payload = (await response.json()) as { error?: string };

      if (!response.ok) {
        toast.error(payload.error ?? "Unable to update the trip.");
        return;
      }

      toast.success(
        next === "IN_PROGRESS"
          ? "Trip started. Vehicle and driver marked on trip."
          : next === "COMPLETED"
            ? "Delivery completed and proof recorded."
            : "Trip cancelled.",
      );
      setCompleteOpen(false);
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function sendPing(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch(`/api/trips/${tripId}/location`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lat: Number(lat),
          lng: Number(lng),
          speedKph: Number(speed),
        }),
      });
      const payload = (await response.json()) as { error?: string };

      if (!response.ok) {
        toast.error(payload.error ?? "Unable to record the location.");
        return;
      }

      toast.success("Location ping recorded.", {
        description: `Updated to ${Number(lat).toFixed(3)}, ${Number(lng).toFixed(3)}.`,
      });
      setPingOpen(false);
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {status === "SCHEDULED" ? (
        <Button onClick={() => changeStatus("IN_PROGRESS")} disabled={busy}>
          <Play className="h-4 w-4" /> Start trip
        </Button>
      ) : null}

      {status === "IN_PROGRESS" ? (
        <>
          <Button onClick={() => setCompleteOpen(true)} disabled={busy}>
            <CheckCircle2 className="h-4 w-4" /> Complete delivery
          </Button>
          <Button variant="outline" onClick={() => setPingOpen(true)} disabled={busy}>
            <MapPin className="h-4 w-4" /> Send location ping
          </Button>
        </>
      ) : null}

      {canManage && (status === "SCHEDULED" || status === "IN_PROGRESS") ? (
        <Button
          variant="outline"
          className="border-rose-200 text-rose-700 hover:bg-rose-50"
          disabled={busy}
          onClick={() => {
            if (window.confirm("Cancel this trip? The vehicle and driver will be released.")) {
              changeStatus("CANCELLED");
            }
          }}
        >
          <XCircle className="h-4 w-4" /> Cancel
        </Button>
      ) : null}

      <Dialog open={completeOpen} onOpenChange={setCompleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Complete delivery</DialogTitle>
            <DialogDescription>
              Capture proof of delivery. The vehicle and driver are released back to the pool.
            </DialogDescription>
          </DialogHeader>

          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              changeStatus("COMPLETED");
            }}
          >
            <Field label="Recipient name" required>
              <Input
                value={recipientName}
                onChange={(event) => setRecipientName(event.target.value)}
                placeholder="Faisal Traders"
                required
              />
            </Field>
            <Field label="Recipient phone">
              <Input
                value={recipientPhone}
                onChange={(event) => setRecipientPhone(event.target.value)}
                placeholder="+92 300 5556677"
              />
            </Field>
            <Field label="Delivery notes">
              <Textarea
                value={proofNotes}
                onChange={(event) => setProofNotes(event.target.value)}
                placeholder="Shipment received in good condition…"
                rows={3}
              />
            </Field>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCompleteOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Saving…" : "Confirm delivery"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={pingOpen} onOpenChange={setPingOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send location ping</DialogTitle>
            <DialogDescription>
              Simulate a GPS update from the driver&apos;s device. This updates the live map and trip
              position.
            </DialogDescription>
          </DialogHeader>

          <form className="space-y-4" onSubmit={sendPing}>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Latitude" required>
                <Input
                  type="number"
                  step="0.0001"
                  min={-90}
                  max={90}
                  value={lat}
                  onChange={(event) => setLat(event.target.value)}
                  required
                />
              </Field>
              <Field label="Longitude" required>
                <Input
                  type="number"
                  step="0.0001"
                  min={-180}
                  max={180}
                  value={lng}
                  onChange={(event) => setLng(event.target.value)}
                  required
                />
              </Field>
            </div>
            <Field label="Speed (km/h)">
              <Input
                type="number"
                min={0}
                max={200}
                value={speed}
                onChange={(event) => setSpeed(event.target.value)}
              />
            </Field>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPingOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Sending…" : "Send ping"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
