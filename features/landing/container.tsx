/*
 * The one width the page's main blocks share, so their edges line up. It holds
 * nothing else; each block keeps the same side gutter (`px-4 lg:px-8`) around it.
 */
export function Container({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto w-full max-w-7xl">{children}</div>;
}
