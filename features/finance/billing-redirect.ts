import { redirect } from "next/navigation";

type Query = Record<string, string | string[] | undefined>;

/**
 * Finance used to be Billing, under /billing. Its old addresses, kept in
 * pins, recents, inbox items and links people saved, land on the same
 * place under /finance, query string and all.
 */
export function toFinance(path: string, query: Query): never {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(query)) {
    for (const v of Array.isArray(value) ? value : value === undefined ? [] : [value]) params.append(name, v);
  }
  const search = params.toString();
  redirect(search ? `${path}?${search}` : path);
}
