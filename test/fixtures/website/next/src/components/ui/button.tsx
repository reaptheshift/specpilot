import type { ComponentProps } from 'react';
import type { VariantProps } from 'tailwind-variants';
import { tv } from '@/lib/variants';

const button = tv({
  base: 'inline-flex min-h-11 items-center justify-center rounded-control px-6 transition-[background-color,color] duration-hover ease-out-soft',
  variants: { variant: { primary: 'bg-accent text-on-accent hover:bg-accent-strong', secondary: 'border border-ink text-ink hover:bg-ink hover:text-page' } },
  defaultVariants: { variant: 'primary' },
});

export type ButtonProps = ComponentProps<'button'> & VariantProps<typeof button>;

export function Button({ variant, className, ...rest }: ButtonProps) {
  return <button type="button" className={button({ variant, className })} {...rest} />;
}
