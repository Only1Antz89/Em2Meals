"use client";

import { useId, useMemo, useRef, useState } from "react";
import { Plus, Search } from "lucide-react";
import type { Ingredient } from "@/lib/domain";
import { categories } from "@/lib/operations";
import { findIngredientReference } from "@/lib/ingredient-reference";
import { Button } from "@/components/ui/button";
import { Field, Pick } from "@/components/form-controls";

type Category = NonNullable<Ingredient["category"]>;
const MAX_MATCHES = 8;

const normalise = (text: string) => text.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Type to find a catalogue ingredient, or add a new one by name. A new
 * business starts with an empty catalogue, so typing a name must always be
 * enough to get an ingredient onto a recipe.
 */
export function IngredientPicker({
  ingredients,
  value,
  onSelect,
  onCreateRequest,
}: {
  ingredients: Ingredient[];
  value: string;
  onSelect: (id: string) => void;
  onCreateRequest: (name: string) => void;
}) {
  const selected = ingredients.find((item) => item.id === value);
  const [query, setQuery] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const text = query ?? selected?.name ?? "";
  const typed = normalise(query ?? "");

  const matches = useMemo(() => {
    const all = typed
      ? ingredients.filter((item) => normalise(item.name).includes(typed))
      : ingredients;
    return [...all]
      .sort((a, b) => {
        const aStarts = normalise(a.name).startsWith(typed) ? 0 : 1;
        const bStarts = normalise(b.name).startsWith(typed) ? 0 : 1;
        return aStarts - bStarts || a.name.localeCompare(b.name);
      })
      .slice(0, MAX_MATCHES);
  }, [ingredients, typed]);
  const exact = ingredients.some((item) => normalise(item.name) === typed);
  const canCreate = !!typed && !exact;
  const options: ({ kind: "pick"; ingredient: Ingredient } | { kind: "create" })[] = [
    ...matches.map((ingredient) => ({ kind: "pick" as const, ingredient })),
    ...(canCreate ? [{ kind: "create" as const }] : []),
  ];

  function choose(index: number) {
    const option = options[index];
    if (!option) return;
    if (option.kind === "pick") onSelect(option.ingredient.id);
    else onCreateRequest((query ?? "").trim());
    setQuery(null);
    setOpen(false);
  }

  return (
    <div className="field ingredient-picker">
      <label htmlFor={`${listId}-input`}>Ingredient</label>
      <div className="ingredient-picker-input">
        <Search size={14} aria-hidden="true" />
        <input
          ref={inputRef}
          id={`${listId}-input`}
          role="combobox"
          aria-expanded={open && (options.length > 0 || !ingredients.length)}
          aria-controls={`${listId}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && options[active] ? `${listId}-option-${active}` : undefined}
          autoComplete="off"
          // The recipe dialog reads this so Escape closes the list first.
          data-escape-closes-list={open || query !== null ? "true" : "false"}
          value={text}
          placeholder={ingredients.length ? "Type to search or add…" : "Type an ingredient name…"}
          onFocus={(event) => { setOpen(true); setActive(0); event.currentTarget.select(); }}
          onBlur={() => { setOpen(false); setQuery(null); }}
          onChange={(event) => { setQuery(event.target.value); setOpen(true); setActive(0); }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") { event.preventDefault(); setOpen(true); setActive((current) => Math.min(current + 1, options.length - 1)); }
            else if (event.key === "ArrowUp") { event.preventDefault(); setActive((current) => Math.max(current - 1, 0)); }
            else if (event.key === "Enter" && open && options.length) { event.preventDefault(); choose(active); }
            else if (event.key === "Escape" && (open || query !== null)) {
              setOpen(false);
              setQuery(null);
            }
          }}
        />
      </div>
      {open ? (
        <ul className="ingredient-picker-list" id={`${listId}-list`} role="listbox" aria-label="Ingredients">
          {options.map((option, index) => (
            <li
              key={option.kind === "pick" ? option.ingredient.id : "create"}
              id={`${listId}-option-${index}`}
              role="option"
              aria-selected={index === active}
              className={`${index === active ? "active" : ""} ${option.kind === "create" ? "create" : ""}`}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActive(index)}
              onClick={() => choose(index)}
            >
              {option.kind === "pick" ? (
                <><strong>{option.ingredient.name}</strong><small>{option.ingredient.category || "other"} · {option.ingredient.unit}</small></>
              ) : (
                <><Plus size={14} aria-hidden="true" /><strong>Add “{(query ?? "").trim()}” as a new ingredient</strong></>
              )}
            </li>
          ))}
          {!options.length ? (
            <li className="empty" role="presentation">
              {ingredients.length ? "No matches yet. Keep typing to add it." : "No ingredients yet. Type a name to add your first one."}
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}

export type NewIngredientDraft = Omit<Ingredient, "id">;

/** Defaults for a new ingredient, using the UK ingredient guide when it knows the name. */
export function newIngredientDefaults(name: string): NewIngredientDraft {
  const reference = findIngredientReference(name);
  const category: Category = reference?.category || "other";
  const unit: Ingredient["unit"] = category === "liquids" ? "ml" : category === "eggs" ? "each" : "g";
  return {
    name,
    category,
    unit,
    packQuantity: unit === "each" ? 1 : 1000,
    packCost: 0,
    yield: 1,
    allergens: reference?.allergens.join(", ") ?? "",
    supplierId: "",
    threshold: 0,
  };
}

const unitLabels: Record<Ingredient["unit"], string> = { g: "grams (g)", ml: "millilitres (ml)", each: "each (whole items)" };

/** Inline form for the price details costing needs on a new ingredient. */
export function NewIngredientForm({
  initialName,
  existingNames,
  onAdd,
  onCancel,
}: {
  initialName: string;
  existingNames: string[];
  onAdd: (ingredient: NewIngredientDraft) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<NewIngredientDraft>(() => newIngredientDefaults(initialName));
  const [packCost, setPackCost] = useState("");
  const [error, setError] = useState("");
  const set = (patch: Partial<NewIngredientDraft>) => setDraft((current) => ({ ...current, ...patch }));

  function submit() {
    const name = draft.name.trim();
    if (!name) return setError("Add the ingredient's name");
    if (existingNames.some((existing) => normalise(existing) === normalise(name)))
      return setError(`${name} is already in your ingredients. Pick it from the list instead.`);
    if (!(draft.packQuantity > 0)) return setError("Add how much comes in a pack");
    const pounds = packCost.trim() === "" ? 0 : Number(packCost);
    if (!Number.isFinite(pounds) || pounds < 0) return setError("Pack cost must be a price in pounds, like 2.50");
    onAdd({ ...draft, name, packCost: Math.round(pounds * 100) });
  }

  return (
    <div className="new-ingredient-form" role="group" aria-label="New ingredient">
      <div className="new-ingredient-heading">
        <strong>New ingredient</strong>
        <span>It’s saved to your ingredients when you save the recipe.</span>
      </div>
      <div className="new-ingredient-grid">
        <Field label="Name" required value={draft.name} onChange={(name) => set({ name })} />
        <Pick label="Category" value={draft.category || "other"} options={categories.map((category) => ({ value: category, label: category }))} onChange={(category) => set({ category: category as Category })} />
        <Pick label="Bought by" value={draft.unit} options={(["g", "ml", "each"] as const).map((unit) => ({ value: unit, label: unitLabels[unit] }))} onChange={(unit) => set({ unit: unit as Ingredient["unit"], packQuantity: unit === "each" ? 1 : draft.packQuantity })} />
        <Field label={`Pack size (${draft.unit})`} type="number" min="0" step="any" required value={draft.packQuantity || ""} onChange={(value) => set({ packQuantity: Number(value) })} />
        <Field label="Pack cost (£)" type="number" min="0" step="0.01" placeholder="e.g. 2.50" value={packCost} onChange={setPackCost} />
        <Field label="Allergens" value={draft.allergens} onChange={(allergens) => set({ allergens })} />
      </div>
      {!packCost.trim() ? <p className="new-ingredient-hint">Add a pack cost so recipe and quote costing is complete. You can also set it later under Inventory → Ingredients.</p> : null}
      {error ? <p className="new-ingredient-error" role="alert">{error}</p> : null}
      <div className="new-ingredient-actions">
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>Cancel</Button>
        <Button type="button" size="sm" onClick={submit}><Plus size={14} /> Add ingredient</Button>
      </div>
    </div>
  );
}
