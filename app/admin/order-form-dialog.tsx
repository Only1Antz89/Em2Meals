"use client";

import { useState } from "react";
import type { Enquiry, Order } from "@/lib/domain";
import { useOps } from "./ops-context";
import { Field, Notes, Pick } from "@/components/form-controls";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type OrderItem = { recipeId: string; quantity: number };

function emptyDetails(): Enquiry {
  return {
    service: "private",
    eventType: "",
    attendees: 10,
    date: "",
    eventTime: "",
    eventEndTime: "",
    arrivalTime: "",
    requests: "",
    dietary: "",
    requirements: [],
    name: "",
    company: "",
    email: "",
    phone: "",
    venue: "",
    address: "",
    postcode: "",
    locality: "",
    access: "",
    unknownDetails: "",
  };
}

function OrderFormContent({
  order,
  onClose,
}: {
  order: Order | null;
  onClose: () => void;
}) {
  const { s, run, busy } = useOps();
  const [details, setDetails] = useState<Enquiry>(() =>
    order ? structuredClone(order.details) : emptyDetails(),
  );
  const [items, setItems] = useState<OrderItem[]>(() =>
    order ? structuredClone(order.items) : [],
  );
  const [error, setError] = useState("");
  const isEditing = !!order;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    try {
      if (!details.name.trim()) throw Error("Enter the contact name.");
      if (!details.email.trim()) throw Error("Enter a contact email address.");
      if (details.phone.trim().length < 5)
        throw Error("Enter a contact phone number (at least 5 characters).");
      if (!details.eventType.trim())
        throw Error("Enter the occasion or event type.");
      if (!(details.attendees >= 1))
        throw Error("Number of attendees must be at least 1.");

      await run("order", {
        ...(order ? { orderId: order.id } : {}),
        details: {
          ...details,
          name: details.name.trim(),
          email: details.email.trim(),
          phone: details.phone.trim(),
          eventType: details.eventType.trim(),
        },
        items,
      });
      onClose();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)}>
      <div className="form-grid">
        <Pick
          label="Service"
          value={details.service}
          options={[
            { value: "private", label: "Private" },
            { value: "corporate", label: "Corporate" },
          ]}
          onChange={(service) => setDetails({ ...details, service })}
        />
        <Field
          label="Event type"
          required
          placeholder="e.g. Private dinner, Corporate lunch"
          value={details.eventType}
          onChange={(eventType) => setDetails({ ...details, eventType })}
        />
        {(
          [
            ["name", "Contact name", "text", true],
            ["company", "Company", "text", false],
            ["email", "Email", "email", true],
            ["phone", "Phone", "tel", true],
            ["date", "Event date", "date", false],
            ["attendees", "Attendees", "number", true],
            ["arrivalTime", "Food arrival", "time", false],
            ["eventTime", "Event start", "time", false],
            ["eventEndTime", "Event end", "time", false],
            ["venue", "Venue", "text", false],
            ["address", "Address", "text", false],
            ["postcode", "Postcode", "text", false],
            ["locality", "Locality", "text", false],
          ] as const
        ).map(([k, label, type, required]) => {
          const detailsRecord = details as unknown as Record<
            string,
            string | number | undefined
          >;
          return (
            <Field
              key={k}
              label={label}
              type={type}
              required={required}
              min={k === "attendees" ? 1 : undefined}
              value={detailsRecord[k] ?? ""}
              onChange={(v) =>
                setDetails({
                  ...details,
                  [k]: type === "number" ? Number(v) : v,
                })
              }
            />
          );
        })}
        {(
          [
            ["requests", "Requested food / theme"],
            ["dietary", "Dietary requirements"],
            ["access", "Building access"],
            ["unknownDetails", "Outstanding details"],
          ] as const
        ).map(([k, label]) => {
          const detailsRecord = details as unknown as Record<
            string,
            string | undefined
          >;
          return (
            <Notes
              key={k}
              label={label}
              value={detailsRecord[k] || ""}
              onChange={(v) => setDetails({ ...details, [k]: v })}
            />
          );
        })}
      </div>

      <h3 className="editor-subtitle">Meals &amp; quantities</h3>
      {items.map((item, i) => (
        <div className="attendee-row" key={i}>
          <Pick
            label="Recipe / variant"
            value={item.recipeId}
            options={s.recipes
              .filter(
                (r) =>
                  (!r.archived && (r.status || "active") === "active") ||
                  r.id === item.recipeId,
              )
              .map((r) => ({
                value: r.id,
                label: r.archived
                  ? `${r.name} · ${r.variant} (archived)`
                  : `${r.name} · ${r.variant}`,
              }))}
            onChange={(v) =>
              setItems(
                items.map((x, j) => (i === j ? { ...x, recipeId: v } : x)),
              )
            }
          />
          <Field
            label="Portions"
            type="number"
            min={1}
            value={item.quantity}
            onChange={(v) =>
              setItems(
                items.map((x, j) =>
                  i === j ? { ...x, quantity: Number(v) } : x,
                ),
              )
            }
          />
          <Button
            type="button"
            variant="ghost"
            onClick={() => setItems(items.filter((_, j) => i !== j))}
          >
            Remove
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        onClick={() => setItems([...items, { recipeId: "", quantity: 1 }])}
      >
        Add meal
      </Button>

      <h3 className="editor-subtitle">Guest requirements</h3>
      {details.requirements.map((r, i) => (
        <div className="attendee-row" key={i}>
          <Field
            label="Guest reference"
            value={r.reference}
            onChange={(v) =>
              setDetails({
                ...details,
                requirements: details.requirements.map((x, j) =>
                  i === j ? { ...x, reference: v } : x,
                ),
              })
            }
          />
          <Field
            label="Requirement"
            value={r.requirements}
            onChange={(v) =>
              setDetails({
                ...details,
                requirements: details.requirements.map((x, j) =>
                  i === j ? { ...x, requirements: v } : x,
                ),
              })
            }
          />
          <Button
            type="button"
            variant="ghost"
            onClick={() =>
              setDetails({
                ...details,
                requirements: details.requirements.filter((_, j) => i !== j),
              })
            }
          >
            Remove
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        onClick={() =>
          setDetails({
            ...details,
            requirements: [
              ...details.requirements,
              {
                reference: "",
                requirements: "",
                meal: "",
                reviewed: false,
              },
            ],
          })
        }
      >
        Add guest
      </Button>

      {error && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}
      <div className="form-actions">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : isEditing ? "Save order" : "Create order"}
        </Button>
      </div>
    </form>
  );
}

export function OrderFormDialog({
  open,
  order,
  onClose,
}: {
  open: boolean;
  order: Order | null;
  onClose: () => void;
}) {
  const isEditing = !!order;
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent className="editor-dialog">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit order details & meals" : "New order"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Changes require a new dietary review and quote acceptance."
              : "Record a phone, email or walk-in booking directly."}
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <OrderFormContent key={order?.id ?? "new"} order={order} onClose={onClose} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
