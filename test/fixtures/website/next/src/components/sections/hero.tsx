import { Button } from '@/components/ui/button';

export type HeroProps = { title: string; cta: string };

export function Hero({ title, cta }: HeroProps) {
  return (
    <section aria-labelledby="hero-title" className="wrap py-section">
      <h1 id="hero-title" className="text-display">
        {title}
      </h1>
      <Button>{cta}</Button>
    </section>
  );
}
