import type { DataViewState } from "@/components/blocks/data-view";
import type { InvoiceCatalogItem } from "@/components/screens/invoice-editor";
import { PRICE_LIST_KINDS, PRICE_LIST_UNITS, type PriceListChange, type PriceListProduct, type PriceListProps } from "@/components/screens/price-list";
import { priceList as priceListDemo } from "@/demo/screens/price-list";
import { inboxService } from "@/features/shell/inbox-service";
import { createMockStore } from "@/lib/mock/store";
import { demoNow, localDay, realAt } from "./clock";

/**
 * The finance mock's price list: what Meridian Works sells and for how
 * much. Only `service.ts` reads this file; screens go through the service.
 */

export type PriceListData = Pick<PriceListProps, "products" | "locations" | "currency" | "today"> & {
  /** The list's filters, sort, columns and layout as last left, on this device. */
  state?: Partial<DataViewState>;
};

interface ProductsState {
  products: PriceListProduct[];
  state?: Partial<DataViewState>;
}

const store = createMockStore<ProductsState>("finance:products", () => ({ products: priceListDemo.products.map((p) => ({ ...p })) }));
const { currency, locations } = priceListDemo;

export const PRICES_HREF = "/finance?view=prices";
const productHref = (id: string) => `${PRICES_HREF}&product=${encodeURIComponent(id)}`;
const round = (n: number) => Math.round(n * 100) / 100;
const money = (n: number) => new Intl.NumberFormat("en-IE", { currency, maximumFractionDigits: 2, minimumFractionDigits: Number.isInteger(n) ? 0 : 2, style: "currency" }).format(n);
const dayText = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "short", timeZone: "UTC" });
const today = () => localDay(demoNow());
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function find(id: string) {
  const product = store.read().products.find((p) => p.id === id);
  if (!product) throw new Error("That product is no longer here.");
  return product;
}

function write(next: PriceListProduct) {
  store.update((data) => ({ ...data, products: data.products.map((p) => (p.id === next.id ? next : p)) }));
  return next;
}

/** What a backend checks before a product is kept, in words. */
function problemWith(p: PriceListProduct, except?: string): string | null {
  const name = p.name.trim();
  if (!name) return "Give it a name";
  const taken = store.read().products.find((x) => x.id !== except && !x.archived && same(x.name, name));
  if (taken) return `${taken.name} is already on the list`;
  if (!p.locations.length) return "Pick where it is sold";
  const unknown = p.locations.find((l) => !locations.includes(l));
  if (unknown) return `${unknown} is not a location`;
  if (!Number.isFinite(p.price) || p.price < 0) return "The price can't be below zero";
  if (p.dayRate !== undefined && !(p.dayRate > 0)) return "A day rate has to be above zero";
  if (!Number.isFinite(p.vat) || p.vat < 0 || p.vat > 100) return "VAT is a percent from 0 to 100";
  if (Object.values(p.overrides ?? {}).some((x) => !Number.isFinite(x) || x < 0)) return "A location's price can't be below zero";
  let step = { from: 1, price: p.price };
  for (const t of (p.tiers ?? []).toSorted((a, b) => a.from - b.from)) {
    if (t.from <= step.from || t.price >= step.price) return "Each step needs more units and a lower price";
    step = t;
  }
  return null;
}

function problemWithChange(p: PriceListProduct, change: PriceListChange): string | null {
  if (p.archived) return `${p.name} is archived`;
  if (!Number.isFinite(change.price) || change.price < 0) return "The new price can't be below zero";
  if (change.price === p.price) return `${p.name} already costs ${money(p.price)}`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(change.effective) || change.effective <= today()) return "Pick a day after today";
  return null;
}

/**
 * What a backend's job would do on its own: a scheduled price takes over
 * on its day, and the product's location prices and volume steps move by
 * the same share.
 */
function applyDue() {
  const day = today();
  const due = store.read().products.filter((p) => p.scheduled && p.scheduled.effective <= day);
  if (!due.length) return;
  const moved = new Map(
    due.map((p) => {
      const change = p.scheduled as PriceListChange;
      const share = p.price > 0 ? change.price / p.price : 1;
      const overrides = p.overrides && Object.fromEntries(Object.entries(p.overrides).map(([l, x]) => [l, round(x * share)]));
      const tiers = p.tiers?.map((t) => ({ ...t, price: round(t.price * share) }));
      const { scheduled: _, ...rest } = p;
      return [p.id, { ...rest, price: change.price, ...(overrides && { overrides }), ...(tiers && { tiers }) } as PriceListProduct];
    }),
  );
  store.update((data) => ({ ...data, products: data.products.map((p) => moved.get(p.id) ?? p) }));
}

const priceKeys = (id: string) => ({ live: `finance:price-live:${id}`, scheduled: `finance:price:${id}` });

/** Tells the inbox about a scheduled price now, and again when it takes over; nothing when it was cancelled. */
async function tellSchedule(p: PriceListProduct, change: PriceListChange | null) {
  const keys = priceKeys(p.id);
  if (!change) {
    await Promise.all([inboxService.withdraw(keys.scheduled), inboxService.withdraw(keys.live)]);
    return;
  }
  const href = productHref(p.id);
  const takesOver = new Date(realAt(Date.parse(`${change.effective}T00:00:00`))).toISOString();
  await inboxService.post({ href, key: keys.scheduled, module: "finance", read: true, text: `You moved ${p.name} to ${money(change.price)} from ${dayText(change.effective)}`, workspace: null });
  await inboxService.post({ at: takesOver, href, key: keys.live, module: "finance", text: `${p.name} is now ${money(change.price)}`, workspace: null });
}

/** The product as stored: what only a backend knows (contracts, use) stays as it was. */
const kept = (given: PriceListProduct, was: PriceListProduct): PriceListProduct => ({ ...given, contracts: was.contracts, name: given.name.trim(), sold: was.sold });

export const products = {
  read(): PriceListData {
    applyDue();
    const data = store.read();
    return { currency, locations, products: data.products, state: data.state, today: today() };
  },
  saveState(state: DataViewState) {
    store.update((data) => ({ ...data, state }));
  },
  create(product: PriceListProduct) {
    if (store.read().products.some((p) => p.id === product.id)) throw new Error("That product is already on the list.");
    const problem = problemWith(product);
    if (problem) throw new Error(problem);
    const next: PriceListProduct = { ...product, archived: undefined, contracts: 0, name: product.name.trim(), scheduled: undefined, sold: 0 };
    store.update((data) => ({ ...data, products: [...data.products, next] }));
    return next;
  },
  update(product: PriceListProduct) {
    const was = find(product.id);
    const problem = problemWith(product, product.id);
    if (problem) throw new Error(problem);
    return write(kept(product, was));
  },
  async schedule(id: string, change: PriceListChange | null) {
    const p = find(id);
    if (change) {
      const problem = problemWithChange(p, change);
      if (problem) throw new Error(problem);
    } else if (!p.scheduled) throw new Error(`${p.name} has no price change.`);
    const next = write(change ? { ...p, scheduled: { ...change, note: change.note?.trim() || undefined } } : { ...p, scheduled: undefined });
    await tellSchedule(next, change);
    return next;
  },
  archive(ids: string[], archived: boolean) {
    const list = ids.map(find);
    const wrong = list.find((p) => Boolean(p.archived) === archived);
    if (wrong) throw new Error(archived ? `${wrong.name} is already archived` : `${wrong.name} is on sale`);
    if (!archived) {
      const clash = list.find((p) => store.read().products.some((x) => x.id !== p.id && !x.archived && same(x.name, p.name)));
      if (clash) throw new Error(`${clash.name} is already on the list.`);
    }
    const wanted = new Set(ids);
    store.update((data) => ({ ...data, products: data.products.map((p) => (wanted.has(p.id) ? { ...p, archived: archived || undefined } : p)) }));
    return list.map((p) => find(p.id));
  },
  duplicate(id: string, copy: PriceListProduct) {
    find(id);
    return products.create(copy);
  },
  /** What the invoice editor's catalog offers: every product on sale, at its list price, under its kind. */
  catalog(): InvoiceCatalogItem[] {
    applyDue();
    return store
      .read()
      .products.filter((p) => !p.archived)
      .map((p) => ({ group: PRICE_LIST_KINDS[p.kind].plural, id: p.id, name: p.name, price: p.price, unit: PRICE_LIST_UNITS[p.unit].one, vat: p.vat }));
  },
  /** Products whose new price takes over soon, soonest first. */
  upcoming(): PriceListProduct[] {
    applyDue();
    return store
      .read()
      .products.filter((p) => p.scheduled && !p.archived)
      .toSorted((a, b) => (a.scheduled?.effective ?? "").localeCompare(b.scheduled?.effective ?? ""));
  },
  href: productHref,
};
