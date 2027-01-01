import { Closing, Footer } from "./closing";
import { Features } from "./features";
import { Hero } from "./hero";

/** The public page, built one section at a time: the hero, the features, the closing. */
export function Landing() {
  return (
    <>
      <main>
        <Hero />
        <Features />
        <Closing />
      </main>
      <Footer />
    </>
  );
}
