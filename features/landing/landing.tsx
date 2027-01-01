import { Features } from "./features";
import { Hero } from "./hero";

/** The public page, built one section at a time: the hero, then the features. */
export function Landing() {
  return (
    <main>
      <Hero />
      <Features />
    </main>
  );
}
