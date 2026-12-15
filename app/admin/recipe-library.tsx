"use client";

import { useDeferredValue, useMemo, useRef, useState, useTransition, type ComponentType } from "react";
import Image from "next/image";
import { Archive, ArchiveRestore, Beef, Check, ChefHat, CircleDollarSign, Droplets, Egg, Fish, Flame, ImagePlus, Leaf, ListChecks, Milk, PackageCheck, Pencil, Plus, Search, Sprout, Upload, Utensils, Wheat, X } from "lucide-react";
import { ingredientAvailable, ingredientPrice, money, normaliseRecipeMeasurement, recipeCostSummary, recipeUnits, today, type Ingredient, type Recipe, type RecipeLine, type RecipeUnit } from "@/lib/domain";
import { can } from "@/lib/access";
import { seasons } from "@/lib/operations";
import { useOps } from "./ops-context";
import { AutoSousIcon } from "./autosous-icon";
import { IngredientInfo } from "@/components/ingredient-info";
import { Field, Pick } from "@/components/form-controls";
import { Button } from "@/components/ui/button";
import { RestrictedMarkdown } from "@/components/menu/restricted-markdown";
import { MarkdownToolbar } from "@/components/menu/markdown-field";
import { IngredientPicker, NewIngredientForm } from "./ingredient-picker";

type Icon = ComponentType<{ size?: number; strokeWidth?: number }>;
const categoryIcons: Record<string, Icon> = { meat: Beef, poultry: ChefHat, "fish & seafood": Fish, vegetables: Leaf, fruit: Sprout, carbohydrates: Wheat, bakery: Wheat, dairy: Milk, eggs: Egg, herbs: Leaf, spices: Flame, condiments: Droplets, "oils & fats": Droplets, liquids: Droplets, "plant proteins": Sprout, other: PackageCheck };
const seasonCopy: Record<(typeof seasons)[number], string> = { Spring: "Fresh starts, lighter plates", Summer: "Sun-ripened flavours", Autumn: "Warm, comforting dishes", Winter: "Hearty food, colder days" };

export function DishImage({ src, name }: { src?: string; name: string }) {
  const [broken, setBroken] = useState(false);
  return src && !broken ? <Image src={src} alt={name} width={900} height={675} unoptimized onError={() => setBroken(true)} className="dish-image" /> : <div className="dish-image image-placeholder"><ImagePlus size={28} /><span>Dish photo to add</span></div>;
}

function recipeCategories(recipe: Recipe, ingredients: Ingredient[]) {
  return [...new Set(recipe.lines.map((line) => ingredients.find((item) => item.id === line.ingredientId)?.category).filter((category): category is NonNullable<Ingredient["category"]> => !!category))];
}

function CategoryTags({ recipe, seasonOverride }: { recipe: Recipe; seasonOverride?: string }) {
  const { s } = useOps();
  const recipeSeason = seasonOverride || recipe.collections?.[0]?.season;
  return <div className="recipe-meta-tags">
    {recipeCategories(recipe, s.ingredients).slice(0, 1).map((category) => { const CategoryIcon = categoryIcons[category] || Utensils; return <span key={category}><CategoryIcon size={13} /> {category === "meat" ? "Main" : category}</span>; })}
    {recipeSeason ? <span><Leaf size={13} /> {recipeSeason}</span> : null}
    {(recipe.status || "active") === "draft" ? <span className="recipe-draft-tag">Draft</span> : null}
    {recipe.archived ? <span className="recipe-draft-tag">Archived</span> : null}
  </div>;
}

const formatQuantity = (value: number) => new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2 }).format(value);

function RecipeDetail({ recipe, onEdit }: { recipe: Recipe; onEdit: (recipe: Recipe) => void }) {
  const { s, run, href, busy, role } = useOps();
  const [servings, setServings] = useState(10);
  const [archiveError, setArchiveError] = useState("");
  const summary = recipeCostSummary(s, recipe);
  const unitCost = summary.cost;
  const collection = recipe.collections?.[0];
  return <section className="recipe-detail-workspace" aria-live="polite">
    <div className="recipe-detail-hero">
      <div className="recipe-detail-media"><DishImage key={recipe.imageUrl} src={recipe.imageUrl} name={recipe.name} /></div>
      <div className="recipe-detail-summary">
        <div className="recipe-detail-actions">
          <Button variant="outline" size="sm" onClick={() => onEdit(structuredClone(recipe))}><Pencil size={14} /> Edit recipe</Button>
          {can(role, "kitchen") ? <Button variant="ghost" size="sm" disabled={busy} onClick={async () => { setArchiveError(""); try { await run("recipe-archive", { id: recipe.id, archived: !recipe.archived }); } catch (e) { setArchiveError((e as Error).message); } }}>{recipe.archived ? <><ArchiveRestore size={14} /> Restore</> : <><Archive size={14} /> Archive</>}</Button> : null}
        </div>
        {collection ? <span className="collection-label">{collection.season} {collection.year}</span> : null}
        <h2>{recipe.name}</h2><p className="recipe-variant">{recipe.variant}</p>
        <div className="recipe-detail-meta"><CategoryTags recipe={recipe} /><label className="servings-control"><span>Servings</span><select value={servings} onChange={(event) => setServings(Number(event.target.value))}>{[1, 5, 10, 20, 50, 100].map((amount) => <option key={amount}>{amount}</option>)}</select></label></div>
        <div className="recipe-cost-cards"><div><span>Cost per portion</span><strong>{money(Math.round(unitCost))}</strong></div><div><span>Total cost ({servings} portions)</span><strong>{money(Math.round(unitCost) * servings)}</strong></div></div>
        {summary.missingPriceCount > 0 ? <p className="panel-note cost-incomplete" role="status">Price needed for {summary.missingPriceCount} {summary.missingPriceCount === 1 ? "ingredient" : "ingredients"} ({summary.missingIngredients.map((i) => i.name).join(", ")}) — shown cost is incomplete. <a href={href("inventory/ingredients")}>Update prices →</a></p> : null}
        {archiveError ? <p role="alert" className="error-message">{archiveError}</p> : null}
      </div>
    </div>
    <div className="recipe-ingredient-heading"><h3>Ingredients ({recipe.lines.length})</h3><span>Calculated for {servings} servings</span></div>
    <div className="recipe-cost-table-wrap"><table className="recipe-cost-table"><thead><tr><th>Ingredient</th><th>Quantity</th><th>Stock status</th><th>Price basis</th><th>Cost</th><th>Purchase shortfall</th></tr></thead><tbody>
      {recipe.lines.map((line) => {
        const ingredient = s.ingredients.find((item) => item.id === line.ingredientId); if (!ingredient) return null;
        const required = (line.quantity / ingredient.yield) * servings;
        const stock = ingredientAvailable(s, ingredient.id);
        const shortfall = Math.max(0, required - stock);
        const price = ingredientPrice(s, ingredient.id);
        const cost = price.unitCost == null ? null : required * price.unitCost;
        const displayUnit = line.displayUnit || ingredient.unit;
        const displayQuantity = (line.displayQuantity ?? line.quantity) * servings;
        return <tr key={ingredient.id}><td><span className="ingredient-name"><span className="ingredient-dot" /><IngredientInfo name={ingredient.name} category={ingredient.category} allergens={ingredient.allergens} /></span></td><td>{formatQuantity(displayQuantity)} {displayUnit}</td><td><span className={`stock-indicator ${shortfall > 0 ? "short" : "ready"}`} /><strong>{shortfall > 0 ? "Needs purchase" : "In stock"}</strong><small>{formatQuantity(stock)} {ingredient.unit} available</small></td><td><strong>{price.label}</strong><small>{price.unitCost == null ? "No usable price" : `${money(Math.round(price.unitCost * ingredient.packQuantity))} / ${ingredient.packQuantity} ${ingredient.unit}`}</small></td><td>{cost == null ? "—" : <strong>{money(Math.round(cost))}</strong>}</td><td>{shortfall > 0 ? `${formatQuantity(shortfall)} ${ingredient.unit}` : "—"}</td></tr>;
      })}
    </tbody></table></div>
    <div className="recipe-instructions-card"><div><ListChecks size={18} /><h3>Cooking instructions</h3></div><Button variant="outline" size="sm" onClick={() => onEdit(structuredClone(recipe))}><Pencil size={14} /> Edit instructions</Button><RestrictedMarkdown source={recipe.instructions || "No instructions recorded yet."} /></div>
  </section>;
}

function EmptyRecipeDetail({ onNew, onBrowse }: { onNew: () => void; onBrowse: () => void }) {
  return <section className="recipe-detail-empty"><div className="empty-plate"><ChefHat size={34} /></div><h2>Select a recipe to see its costing</h2><p>Choose a recipe from the library to review ingredients, stock, costs and cooking instructions.</p><div><Button onClick={onNew}><Plus size={16} /> New recipe</Button><Button variant="outline" onClick={onBrowse}>Browse all recipes</Button></div></section>;
}

export function RecipeLibrary({ onEdit, onNew }: { onEdit: (recipe: Recipe) => void; onNew: () => void }) {
  const { s } = useOps();
  const [year, setYear] = useState(today().slice(0, 4));
  const [season, setSeason] = useState<string>("Summer");
  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const deferredQuery = useDeferredValue(query);
  const [selected, setSelected] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const years = useMemo(() => [...new Set([Number(today().slice(0, 4)), ...s.recipes.flatMap((recipe) => (recipe.collections || []).map((collection) => collection.year))])].sort((a, b) => b - a).map(String), [s.recipes]);
  const filtered = useMemo(() => s.recipes.filter((recipe) => (showArchived || !recipe.archived) && (season === "all" || (recipe.collections || []).some((collection) => collection.year === Number(year) && collection.season === season)) && `${recipe.name} ${recipe.variant}`.toLowerCase().includes(deferredQuery.toLowerCase())), [s.recipes, showArchived, season, year, deferredQuery]);
  const selectedRecipe = s.recipes.find((recipe) => recipe.id === selected && filtered.some((item) => item.id === recipe.id));
  const chooseSeason = (next: string) => startTransition(() => { setSeason(next); setSelected(null); });
  function chooseRecipe(id: string) { const update = () => setSelected(id); if ("startViewTransition" in document) (document as Document & { startViewTransition: (callback: () => void) => void }).startViewTransition(update); else startTransition(update); }
  return <div className="recipe-library-shell">
    <div className="recipe-page-toolbar"><Pick label="Collection year" value={year} onChange={(value) => { setYear(value); setSelected(null); }} options={years} /><label className="recipe-search"><Search size={18} /><span className="sr-only">Search dishes and variants</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search dishes and variants…" /></label><div className="inline-actions"><Button type="button" variant={showArchived ? "secondary" : "outline"} aria-pressed={showArchived} onClick={() => setShowArchived((value) => !value)}>Show archived</Button><Button onClick={onNew}><Plus size={17} /> New recipe</Button></div></div>
    <div className="season-selectors" aria-label="Recipe seasons">{seasons.map((name) => { const count = s.recipes.filter((recipe) => (showArchived || !recipe.archived) && (recipe.collections || []).some((collection) => collection.year === Number(year) && collection.season === name)).length; const active = season === name; return <button key={name} className={`season-selector ${active ? "selected" : ""}`} aria-pressed={active} onClick={() => chooseSeason(name)}><Image src={`/images/recipes/seasons/${name.toLowerCase()}.png`} alt="" width={700} height={230} sizes="(max-width: 820px) 50vw, 25vw" loading="eager" />{active ? <span className="season-check"><Check size={18} /></span> : null}<span className="season-selector-copy"><strong>{name}</strong><small>{seasonCopy[name]}</small><em>{count} {count === 1 ? "recipe" : "recipes"}</em></span></button>; })}</div>
    <div className="recipe-master-detail"><aside className="recipe-rail"><header><div><h2>{season === "all" ? "All" : season} recipes</h2><span>{filtered.length} recipes</span></div></header><div className="recipe-rail-list">{filtered.map((recipe) => { const summary = recipeCostSummary(s, recipe); return <button key={recipe.id} onClick={() => chooseRecipe(recipe.id)} className={`recipe-rail-card ${selected === recipe.id ? "selected" : ""}`} aria-pressed={selected === recipe.id}><DishImage src={recipe.imageUrl} name={recipe.name} /><span className="recipe-rail-copy"><strong>{recipe.name}</strong><small>{recipe.variant}</small><CategoryTags recipe={recipe} seasonOverride={season === "all" ? undefined : season} /></span><span className="recipe-rail-price"><strong>{money(Math.round(summary.cost))}</strong><small>per portion</small>{summary.missingPriceCount > 0 ? <small className="cost-incomplete">Price needed for {summary.missingPriceCount} {summary.missingPriceCount === 1 ? "ingredient" : "ingredients"}</small> : null}</span></button>; })}{!filtered.length ? <div className="recipe-rail-empty"><p>No recipes match this collection.</p><Button size="sm" onClick={onNew}>Add recipe</Button></div> : null}</div></aside>{selectedRecipe ? <RecipeDetail key={selectedRecipe.id} recipe={selectedRecipe} onEdit={onEdit} /> : <EmptyRecipeDetail onNew={onNew} onBrowse={() => chooseSeason("all")} />}</div>
  </div>;
}

type DraftIngredient = Ingredient & { onlineEstimate?: Ingredient["onlineEstimate"] };
type AiResult = { draft: { variant: string; ingredients: { name: string; ingredientId: string | null; quantity: number; unit: RecipeUnit; category: NonNullable<Ingredient["category"]>; baseUnit: Ingredient["unit"]; allergens: string; conversionConfirmed: boolean; confidence: string; note: string }[]; instructions: string; uncertaintyFlags: string[] }; estimates: { name: string; packQuantity: number; packCost: number; sourceUrl: string; sourceTitle: string }[]; sources: { title: string; url: string }[]; generatedAt: string };
const createRecipe = (): Recipe => ({ id: "", name: "", variant: "", createdAt: today(), instructions: "", status: "draft", collections: [{ year: Number(today().slice(0, 4)), season: "Summer" }], lines: [] });

export function RecipeEditor({ initial, onClose }: { initial?: Recipe | null; onClose: () => void }) {
  const { s, api, run, busy } = useOps();
  const [recipe, setRecipe] = useState<Recipe>(() => structuredClone(initial || createRecipe()));
  const [newIngredients, setNewIngredients] = useState<DraftIngredient[]>([]);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [aiResult, setAiResult] = useState<AiResult | null>(null);
  const [acceptedEstimates, setAcceptedEstimates] = useState<Set<string>>(new Set());
  const [step, setStep] = useState(0);
  const [creating, setCreating] = useState<{ index: number; name: string } | null>(null);
  const instructionRef = useRef<HTMLTextAreaElement>(null);
  const wizard = s.settings.recipeEditorMode === "wizard";
  const allIngredients = [...s.ingredients, ...newIngredients];
  const validLines = recipe.lines.filter((line) => line.ingredientId && line.quantity > 0 && line.conversionConfirmed !== false);
  const incomplete = recipe.lines.some((line) => line.conversionConfirmed === false);
  function updateLine(index: number, patch: Partial<RecipeLine>) { setRecipe((current) => ({ ...current, lines: current.lines.map((line, lineIndex) => lineIndex === index ? { ...line, ...patch } : line) })); }
  function chooseIngredient(index: number, ingredientId: string, known?: Ingredient) { const next = known || allIngredients.find((item) => item.id === ingredientId); if (!next) return; updateLine(index, { ingredientId, displayUnit: next.unit, displayQuantity: 1, quantity: 1, conversionConfirmed: true }); }
  function setDisplayMeasurement(index: number, displayQuantity: number, displayUnit: RecipeUnit) { const line = recipe.lines[index]; const ingredient = allIngredients.find((item) => item.id === line.ingredientId); if (!ingredient) return updateLine(index, { displayQuantity, displayUnit, quantity: displayQuantity, conversionConfirmed: false }); const normalised = normaliseRecipeMeasurement(displayQuantity, displayUnit, ingredient.unit); updateLine(index, { displayQuantity, displayUnit, quantity: normalised ?? displayQuantity, conversionConfirmed: normalised != null }); }
  async function uploadImage(file?: File) { if (!file) return; setUploading(true); setError(""); try { const body = new FormData(); body.set("file", file); const response = await fetch("/api/admin/uploads", { method: "POST", body }); const result = await response.json() as { url?: string; error?: string }; if (!response.ok || !result.url) throw Error(result.error || "Upload failed"); setRecipe((current) => ({ ...current, imageUrl: result.url })); } catch (uploadError) { setError((uploadError as Error).message); } finally { setUploading(false); } }
  async function generateDraft() { setError(""); setAiResult(null); try { setAiResult(await api("recipe-assistant", { dishName: recipe.name, variant: recipe.variant })); } catch (aiError) { setError((aiError as Error).message); } }
  function applyAiDraft() { if (!aiResult) return; const added: DraftIngredient[] = []; const lines = aiResult.draft.ingredients.map((suggestion) => { let ingredientId = suggestion.ingredientId; if (!ingredientId) { ingredientId = `recipe-${crypto.randomUUID()}`; const estimate = aiResult.estimates.find((item) => item.name.toLowerCase() === suggestion.name.toLowerCase()); const accepted = estimate && acceptedEstimates.has(estimate.name); added.push({ id: ingredientId, name: suggestion.name, category: suggestion.category, unit: suggestion.baseUnit, packQuantity: accepted ? estimate.packQuantity : 1, packCost: accepted ? estimate.packCost : 0, yield: 1, allergens: suggestion.allergens, supplierId: "", threshold: 0, onlineEstimate: accepted ? { ...estimate, researchedAt: aiResult.generatedAt, acceptedAt: new Date().toISOString() } : undefined }); } const ingredient = s.ingredients.find((item) => item.id === ingredientId) || added.find((item) => item.id === ingredientId)!; const normalised = normaliseRecipeMeasurement(suggestion.quantity, suggestion.unit, ingredient.unit); return { ingredientId, displayQuantity: suggestion.quantity, displayUnit: suggestion.unit, quantity: normalised ?? suggestion.quantity, conversionConfirmed: suggestion.conversionConfirmed && normalised != null }; }); setNewIngredients((current) => [...current, ...added]); setRecipe((current) => ({ ...current, variant: current.variant || aiResult.draft.variant, instructions: aiResult.draft.instructions, lines })); setAiResult(null); }
  async function save(status: "draft" | "active") { setError(""); try { if (!recipe.name.trim() || !recipe.variant.trim()) throw Error("Add a dish name and variant"); if (!validLines.length) throw Error("Add at least one complete ingredient"); if (incomplete) throw Error("Review culinary measurement conversions before saving"); await run("recipe-save", { recipe: { ...recipe, id: recipe.id || undefined, status, lines: validLines }, ingredients: newIngredients.filter((item) => validLines.some((line) => line.ingredientId === item.id)) }); onClose(); } catch (saveError) { setError((saveError as Error).message); } }
  const showDetails = !wizard || step === 0, showIngredients = !wizard || step === 1, showInstructions = !wizard || step === 2;
  const editorCost = recipeCostSummary({ ...s, ingredients: allIngredients }, { ...recipe, lines: validLines });
  return <div className="recipe-editor-workspace">
    <header className="recipe-editor-header"><div><span>{initial ? "Edit recipe" : "Create recipe"}</span><h2>{recipe.name || "New recipe"}</h2><p>Build the dish, confirm its costing and keep every instruction together.</p></div><button type="button" className="recipe-editor-close" onClick={onClose} aria-label="Close recipe editor"><X size={20} /></button></header>
    {wizard ? <nav className="recipe-editor-steps" aria-label="Recipe editor steps">{["Details", "Ingredients", "Instructions"].map((label, index) => <button type="button" key={label} className={step === index ? "selected" : ""} onClick={() => setStep(index)}><span>{index + 1}</span>{label}</button>)}</nav> : null}
    <div className="recipe-editor-body">
      {showDetails ? <section className="recipe-editor-section recipe-editor-details"><div className="editor-section-title"><div><ChefHat size={18} /><h3>Recipe details</h3></div><Button type="button" variant="outline" size="sm" disabled={!recipe.name || busy} onClick={() => void generateDraft()}><AutoSousIcon size={15} /> Fill with AutoSous</Button></div><div className="recipe-editor-detail-grid"><label className="recipe-image-drop" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); void uploadImage(event.dataTransfer.files[0]); }}>{recipe.imageUrl ? <DishImage src={recipe.imageUrl} name={recipe.name || "Recipe preview"} /> : <><Upload size={26} /><strong>Upload dish image</strong><span>Drop JPG, PNG or WebP here</span></>}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={(event) => void uploadImage(event.target.files?.[0])} /></label><div className="recipe-editor-fields"><Field label="Dish name" required value={recipe.name} onChange={(name) => setRecipe({ ...recipe, name })} /><Field label="Variant" required value={recipe.variant} onChange={(variant) => setRecipe({ ...recipe, variant })} /><Field label="Entry date" type="date" value={recipe.createdAt || today()} onChange={(createdAt) => setRecipe({ ...recipe, createdAt })} /><div className="editor-season-picks"><span>Season collection</span>{seasons.map((season) => { const active = recipe.collections?.some((collection) => collection.season === season); return <button type="button" key={season} className={active ? "selected" : ""} onClick={() => setRecipe({ ...recipe, collections: active ? (recipe.collections || []).filter((collection) => collection.season !== season) : [...(recipe.collections || []), { year: Number(today().slice(0, 4)), season }] })}>{active ? <Check size={13} /> : <Leaf size={13} />}{season}</button>; })}</div></div></div></section> : null}
      {showIngredients ? <section className="recipe-editor-section"><div className="editor-section-title"><div><CircleDollarSign size={18} /><h3>Ingredients & costing</h3></div><span className={incomplete || editorCost.missingPriceCount > 0 ? "cost-incomplete" : "cost-ready"}>{incomplete ? "Conversion review needed" : editorCost.missingPriceCount > 0 ? `${money(Math.round(editorCost.cost))} / portion · Price needed for ${editorCost.missingPriceCount} ${editorCost.missingPriceCount === 1 ? "ingredient" : "ingredients"}` : `${money(Math.round(editorCost.cost))} / portion`}</span></div><div className="editor-ingredient-list">{recipe.lines.map((line, index) => { const ingredient = allIngredients.find((item) => item.id === line.ingredientId); const missingPrice = ingredient ? ingredientPrice({ ...s, ingredients: allIngredients }, ingredient.id).unitCost == null : false; return <div className={`editor-ingredient-row ${line.conversionConfirmed === false ? "needs-review" : ""}`} key={`${line.ingredientId}-${index}`}><IngredientPicker ingredients={allIngredients.filter((item) => !item.archived || item.id === line.ingredientId)} value={line.ingredientId} onSelect={(ingredientId) => { setCreating(null); chooseIngredient(index, ingredientId); }} onCreateRequest={(name) => setCreating({ index, name })} /><Field label="Amount / portion" type="number" step="any" value={line.displayQuantity ?? line.quantity} onChange={(value) => setDisplayMeasurement(index, Number(value), line.displayUnit || ingredient?.unit || "g")} /><Pick label="Measure" value={line.displayUnit || ingredient?.unit || "g"} options={[...recipeUnits]} onChange={(unit) => setDisplayMeasurement(index, line.displayQuantity ?? line.quantity, unit as RecipeUnit)} /><div className="ingredient-row-status"><span>{ingredient ? <IngredientInfo name={ingredient.name} category={ingredient.category} allergens={ingredient.allergens}>{ingredient.category || "other"}</IngredientInfo> : "Select ingredient"}</span>{line.conversionConfirmed === false && ingredient ? <label className="conversion-review">Base {ingredient.unit}<input aria-label={`Base ${ingredient.unit} per portion`} type="number" min="0.001" step="any" value={line.quantity} onChange={(event) => updateLine(index, { quantity: Number(event.target.value) })} /><button type="button" onClick={() => updateLine(index, { conversionConfirmed: line.quantity > 0 })}>Confirm</button></label> : <small>{ingredient ? `${formatQuantity(line.quantity)} ${ingredient.unit}${missingPrice ? " · Price needed" : " costed"}` : "Not costed"}</small>}</div><Button type="button" variant="ghost" size="sm" onClick={() => { setCreating(null); setRecipe({ ...recipe, lines: recipe.lines.filter((_, lineIndex) => lineIndex !== index) }); }}><X size={16} /><span className="sr-only">Remove ingredient</span></Button>{creating?.index === index ? <NewIngredientForm key={creating.name} initialName={creating.name} existingNames={allIngredients.map((item) => item.name)} onCancel={() => setCreating(null)} onAdd={(draft) => { const ingredient = { ...draft, id: `recipe-${crypto.randomUUID()}` }; setNewIngredients((current) => [...current, ingredient]); chooseIngredient(index, ingredient.id, ingredient); setCreating(null); }} /> : null}</div>; })}</div><Button type="button" variant="outline" onClick={() => setRecipe({ ...recipe, lines: [...recipe.lines, { ingredientId: "", quantity: 1, displayQuantity: 1, displayUnit: "g", conversionConfirmed: true }] })}><Plus size={15} /> Add ingredient</Button></section> : null}
      {showInstructions ? <section className="recipe-editor-section"><div className="editor-section-title"><div><ListChecks size={18} /><h3>Cooking instructions</h3></div><Button type="button" variant="outline" size="sm" disabled={!recipe.name || busy} onClick={() => void generateDraft()}><AutoSousIcon size={15} /> AutoSous autofill</Button></div><MarkdownToolbar target={instructionRef} value={recipe.instructions || ""} onChange={(instructions) => setRecipe({ ...recipe, instructions })} label="Instruction formatting" /><div className="instruction-editor-grid"><textarea ref={instructionRef} value={recipe.instructions || ""} onChange={(event) => setRecipe({ ...recipe, instructions: event.target.value })} placeholder="Add method, temperatures, timings and plating notes…" /><div className="instruction-preview"><span>Preview</span><RestrictedMarkdown source={recipe.instructions || "Your formatted instructions will appear here."} /></div></div></section> : null}
      {aiResult ? <section className="ai-recipe-review" aria-live="polite"><div className="ai-review-heading"><div><AutoSousIcon size={18} /><div><h3>Review AutoSous draft</h3><p>Nothing changes until you apply this draft and save the recipe.</p></div></div><button type="button" onClick={() => setAiResult(null)}><X size={18} /></button></div><div className="ai-review-grid"><div><h4>Matched & needed ingredients</h4>{aiResult.draft.ingredients.map((item) => <div className="ai-review-line" key={item.name}><span><strong><IngredientInfo name={item.name} category={item.category} allergens={item.allergens} /></strong><small>{item.quantity} {item.unit} · {item.ingredientId ? "Matched to catalogue" : "New ingredient"}</small></span><em>{item.confidence}</em></div>)}</div><div><h4>Review flags</h4>{aiResult.draft.uncertaintyFlags.length ? <ul>{aiResult.draft.uncertaintyFlags.map((flag) => <li key={flag}>{flag}</li>)}</ul> : <p>No uncertainty flags returned.</p>}</div></div>{aiResult.estimates.length ? <div className="ai-price-estimates"><h4>Provisional online prices</h4><p>Select estimates to explicitly accept them into this draft.</p>{aiResult.estimates.map((estimate) => <label key={estimate.name}><input type="checkbox" checked={acceptedEstimates.has(estimate.name)} onChange={(event) => setAcceptedEstimates((current) => { const next = new Set(current); if (event.target.checked) next.add(estimate.name); else next.delete(estimate.name); return next; })} /><span><strong>{estimate.name}</strong><small>{money(estimate.packCost)} / {estimate.packQuantity} base units · <a href={estimate.sourceUrl} target="_blank" rel="noreferrer">{estimate.sourceTitle} ↗</a></small></span></label>)}</div> : null}<div className="ai-review-actions"><Button type="button" variant="outline" onClick={() => setAiResult(null)}>Discard</Button><Button type="button" onClick={applyAiDraft}><Check size={15} /> Apply reviewed draft</Button></div></section> : null}
      {error ? <p role="alert" className="error-message recipe-editor-error">{error}</p> : null}
    </div>
    <footer className="recipe-editor-footer"><span>{validLines.length} ingredients · {recipe.createdAt || today()}</span><div>{wizard && step > 0 ? <Button type="button" variant="outline" onClick={() => setStep(step - 1)}>Back</Button> : null}{wizard && step < 2 ? <Button type="button" onClick={() => setStep(step + 1)}>Continue</Button> : <><Button type="button" variant="outline" disabled={busy} onClick={() => void save("draft")}>Save draft</Button><Button type="button" disabled={busy || incomplete} onClick={() => void save("active")}>{busy ? "Saving…" : "Save & activate"}</Button></>}</div></footer>
  </div>;
}
