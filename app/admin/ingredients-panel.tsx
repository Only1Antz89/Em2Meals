"use client";

import { useMemo, useState } from "react";
import { Archive, ArchiveRestore, Pencil } from "lucide-react";
import {
  ingredientAvailable,
  ingredientPrice,
  money,
  type Ingredient,
} from "@/lib/domain";
import { categories } from "@/lib/operations";
import { can } from "@/lib/access";
import { useOps } from "./ops-context";
import { Add, GridTable, Panel, Tag } from "./admin-client";
import { IngredientInfo } from "@/components/ingredient-info";
import { Field, Pick } from "@/components/form-controls";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Category = NonNullable<Ingredient["category"]>;

type IngredientFormState = {
  id?: string;
  name: string;
  category: Category;
  unit: Ingredient["unit"];
  packQuantity: string;
  packCost: string;
  yieldPercent: string;
  allergens: string;
  supplierId: string;
  threshold: string;
};

const unitLabels: Record<Ingredient["unit"], string> = {
  g: "grams (g)",
  ml: "millilitres (ml)",
  each: "each (whole items)",
};

const formatQty = (value: number) =>
  new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2 }).format(value);

function emptyForm(): IngredientFormState {
  return {
    name: "",
    category: "other",
    unit: "g",
    packQuantity: "1000",
    packCost: "",
    yieldPercent: "100",
    allergens: "",
    supplierId: "",
    threshold: "0",
  };
}

function formFromIngredient(ingredient: Ingredient): IngredientFormState {
  return {
    id: ingredient.id,
    name: ingredient.name,
    category: ingredient.category || "other",
    unit: ingredient.unit,
    packQuantity: String(ingredient.packQuantity),
    packCost:
      ingredient.packCost > 0 ? (ingredient.packCost / 100).toFixed(2) : "",
    yieldPercent: String(Math.round(ingredient.yield * 10000) / 100),
    allergens: ingredient.allergens,
    supplierId: ingredient.supplierId || "",
    threshold: String(ingredient.threshold ?? 0),
  };
}

export function IngredientsRegister() {
  const { s, run, busy, role } = useOps();
  const canEdit = can(role, "kitchen");
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Ingredient | null>(null);
  const [form, setForm] = useState<IngredientFormState>(emptyForm);
  const [error, setError] = useState("");
  const [listError, setListError] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return s.ingredients
      .filter((item) => showArchived || !item.archived)
      .filter((item) => !categoryFilter || (item.category || "other") === categoryFilter)
      .filter(
        (item) =>
          !q ||
          `${item.name} ${item.allergens} ${item.category || "other"}`
            .toLowerCase()
            .includes(q),
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [s.ingredients, showArchived, categoryFilter, query]);

  const supplierOptions = useMemo(() => {
    const available = s.suppliers.filter(
      (sup) => !sup.archived || sup.id === form.supplierId,
    );
    return [
      { value: "", label: "None" },
      ...available.map((sup) => ({
        value: sup.id,
        label: sup.archived ? `${sup.name} (archived)` : sup.name,
      })),
    ];
  }, [s.suppliers, form.supplierId]);

  function openNew() {
    setEditing(null);
    setForm(emptyForm());
    setError("");
    setDialogOpen(true);
  }

  function openEdit(ingredient: Ingredient) {
    setEditing(ingredient);
    setForm(formFromIngredient(ingredient));
    setError("");
    setDialogOpen(true);
  }

  async function toggleArchive(ingredient: Ingredient) {
    setListError("");
    try {
      await run("ingredient-archive", {
        id: ingredient.id,
        archived: !ingredient.archived,
      });
    } catch (err) {
      setListError((err as Error).message);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const name = form.name.trim();
    if (!name) return setError("Add the ingredient's name.");
    const packQuantity = Number(form.packQuantity);
    if (!Number.isFinite(packQuantity) || packQuantity <= 0)
      return setError("Pack size must be greater than zero.");
    const pounds = form.packCost.trim() === "" ? 0 : Number(form.packCost);
    if (!Number.isFinite(pounds) || pounds < 0)
      return setError("Pack cost must be a price in pounds, like 2.50.");
    const yieldPercent = Number(form.yieldPercent);
    if (!Number.isFinite(yieldPercent) || yieldPercent <= 0 || yieldPercent > 100)
      return setError("Usable yield must be between 1% and 100%.");
    const threshold = form.threshold.trim() === "" ? 0 : Number(form.threshold);
    if (!Number.isFinite(threshold) || threshold < 0)
      return setError("Restock level must be zero or more.");

    try {
      await run("ingredient", {
        id: editing?.id,
        name,
        category: form.category,
        unit: form.unit,
        packQuantity,
        packCost: Math.round(pounds * 100),
        yield: yieldPercent / 100,
        allergens: form.allergens.trim(),
        supplierId: form.supplierId,
        threshold,
      });
      setDialogOpen(false);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const parsedPackCost = form.packCost.trim() === "" ? 0 : Number(form.packCost);
  const showCostHint = !form.packCost.trim() || parsedPackCost === 0;

  return (
    <>
      <Panel
        title="Ingredients"
        action={
          canEdit ? <Add onClick={openNew}>Add ingredient</Add> : undefined
        }
      >
        <div className="inventory-filter-bar">
          <Field
            label="Search"
            value={query}
            onChange={setQuery}
            placeholder="Name, allergen or category…"
          />
          <Pick
            label="Category"
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={[
              { value: "", label: "All categories" },
              ...categories.map((cat) => ({ value: cat, label: cat })),
            ]}
          />
          <label className="check-label">
            <Checkbox
              checked={showArchived}
              onCheckedChange={(checked) => setShowArchived(checked === true)}
            />
            <span>Show archived</span>
          </label>
        </div>

        {listError && (
          <p role="alert" className="error-message">
            {listError}
          </p>
        )}

        <GridTable
          heads={[
            "Ingredient",
            "Category",
            "Pack",
            "Price",
            "Yield",
            "Allergens",
            "Supplier",
            "Stock / restock",
            "",
          ]}
          rows={filtered.map((ingredient) => {
            const price = ingredientPrice(s, ingredient.id);
            const supplier = s.suppliers.find(
              (sup) => sup.id === ingredient.supplierId,
            );
            const stock = ingredientAvailable(s, ingredient.id);
            return [
              <span key="name">
                <IngredientInfo
                  name={ingredient.name}
                  category={ingredient.category}
                  allergens={ingredient.allergens}
                />
                {ingredient.archived ? (
                  <>
                    {" "}
                    <Tag>Archived</Tag>
                  </>
                ) : null}
              </span>,
              <span key="category" className="stock-category">
                {ingredient.category || "other"}
              </span>,
              `${formatQty(ingredient.packQuantity)} ${ingredient.unit}`,
              price.unitCost == null ? (
                <Tag key="price" tone="amber">
                  Price needed
                </Tag>
              ) : (
                <span key="price">
                  {money(Math.round(price.unitCost * ingredient.packQuantity))}
                  <small className="subtext">{price.label}</small>
                </span>
              ),
              `${Math.round(ingredient.yield * 100)}%`,
              ingredient.allergens || "None recorded",
              supplier ? supplier.name : "Unassigned",
              <span key="stock">
                {formatQty(stock)} {ingredient.unit}
                <small className="subtext">
                  Restock at {formatQty(ingredient.threshold)} {ingredient.unit}
                </small>
              </span>,
              canEdit ? (
                <div key="actions" className="inline-actions">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => openEdit(ingredient)}
                  >
                    <Pencil size={14} /> Edit
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => void toggleArchive(ingredient)}
                  >
                    {ingredient.archived ? (
                      <>
                        <ArchiveRestore size={14} /> Restore
                      </>
                    ) : (
                      <>
                        <Archive size={14} /> Archive
                      </>
                    )}
                  </Button>
                </div>
              ) : (
                "—"
              ),
            ];
          })}
          empty={
            s.ingredients.length
              ? "No ingredients match these filters."
              : "No ingredients yet. Add your first ingredient to receive stock, record purchases and cost recipes."
          }
        />
      </Panel>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="editor-dialog">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit ingredient" : "Add ingredient"}
            </DialogTitle>
            <DialogDescription>
              {editing
                ? "Update pack pricing, allergens, yield, supplier or restock thresholds."
                : "Add an ingredient directly to your catalogue so you can receive stock or cost recipes."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(event) => void submit(event)}>
            <div className="form-grid">
              <Field
                label="Name"
                required
                value={form.name}
                onChange={(name) => setForm({ ...form, name })}
              />
              <Pick
                label="Category"
                value={form.category}
                options={categories.map((cat) => ({ value: cat, label: cat }))}
                onChange={(category) =>
                  setForm({ ...form, category: category as Category })
                }
              />
              <Pick
                label="Bought by"
                value={form.unit}
                options={(["g", "ml", "each"] as const).map((unit) => ({
                  value: unit,
                  label: unitLabels[unit],
                }))}
                onChange={(unit) =>
                  setForm({
                    ...form,
                    unit: unit as Ingredient["unit"],
                    packQuantity:
                      !editing && unit === "each" ? "1" : form.packQuantity,
                  })
                }
              />
              <Field
                label={`Pack size (${form.unit})`}
                type="number"
                min="0.001"
                step="any"
                required
                value={form.packQuantity}
                onChange={(packQuantity) => setForm({ ...form, packQuantity })}
              />
              <Field
                label="Pack cost (£)"
                type="number"
                min="0"
                step="0.01"
                placeholder="e.g. 2.50"
                value={form.packCost}
                onChange={(packCost) => setForm({ ...form, packCost })}
              />
              <Field
                label="Usable yield (%)"
                type="number"
                min="1"
                max="100"
                step="1"
                required
                value={form.yieldPercent}
                onChange={(yieldPercent) => setForm({ ...form, yieldPercent })}
              />
              <Field
                label="Allergens"
                placeholder="e.g. Milk, Eggs, Gluten"
                value={form.allergens}
                onChange={(allergens) => setForm({ ...form, allergens })}
              />
              <Pick
                label="Preferred supplier"
                value={form.supplierId}
                options={supplierOptions}
                onChange={(supplierId) => setForm({ ...form, supplierId })}
              />
              <Field
                label={`Restock level (${form.unit})`}
                type="number"
                min="0"
                step="any"
                value={form.threshold}
                onChange={(threshold) => setForm({ ...form, threshold })}
              />
            </div>

            {showCostHint && (
              <p className="panel-note">
                Add a pack cost so recipes and quotes calculate accurately.
              </p>
            )}
            {editing && (
              <p className="panel-note">
                Changing allergens flags open enquiries and quotes for dietary
                re-review.
              </p>
            )}
            {error && (
              <p role="alert" className="error-message">
                {error}
              </p>
            )}
            <div className="form-actions">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy
                  ? "Saving…"
                  : editing
                    ? "Save changes"
                    : "Add ingredient"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
