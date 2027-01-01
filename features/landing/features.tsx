import { Container } from "./container";
import { FEATURES } from "./copy";
import { FeatureCard } from "./feature-card";
import { code, display } from "./fonts";

/** What the template does, one card to a screen, changing sides down the page. */
export function Features() {
  return (
    <section aria-label="Features" className={`bg-background px-4 py-16 font-(family-name:--font-code) lg:px-8 lg:py-24 ${display.variable} ${code.variable}`}>
      <Container>
        <ul className="flex flex-col gap-4 lg:gap-6">
          {FEATURES.map((feature, index) => (
            <FeatureCard feature={feature} flip={index % 2 === 1} key={feature.id} />
          ))}
        </ul>
      </Container>
    </section>
  );
}
