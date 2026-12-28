/**
 * Where spaces sends people. Only addresses cross modules here.
 */

export const SPACES_HREF = "/spaces";
export const floorHref = () => SPACES_HREF;
export const portalHref = (clientId?: string, section?: string) => {
  const q = new URLSearchParams({ view: "portal" });
  if (clientId) q.set("company", clientId);
  if (section && section !== "home") q.set("section", section);
  return `/spaces?${q}`;
};
