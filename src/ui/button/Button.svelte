<script lang="ts" module>
  import { tv, type VariantProps } from 'tailwind-variants';

  // Locally-owned shadcn-svelte Button recipe (MIT), tailored to Cubision tokens.
  export const buttonVariants = tv({
    base: 'inline-flex min-h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-[18px]',
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary/85',
        outline: 'border border-border bg-surface hover:bg-muted',
        ghost: 'text-muted-foreground hover:bg-muted hover:text-foreground',
      },
      size: { default: '', icon: 'size-11 px-0' },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  });
  export type ButtonVariant = VariantProps<typeof buttonVariants>;
</script>

<script lang="ts">
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import type { Snippet } from 'svelte';
  import { cn } from '../utils';

  type Props = HTMLButtonAttributes & ButtonVariant & { children?: Snippet };
  let {
    class: className,
    variant,
    size,
    children,
    type = 'button',
    ...rest
  }: Props = $props();
</script>

<button
  {type}
  class={cn(buttonVariants({ variant, size }), className)}
  {...rest}
>
  {@render children?.()}
</button>
