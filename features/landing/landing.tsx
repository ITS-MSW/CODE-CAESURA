import { Hero } from "./hero";

/** The public page. Built one section at a time; the hero is the first. */
export function Landing() {
  return (
    <main>
      <Hero />
    </main>
  );
}
