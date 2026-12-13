# Reelo design system

Reelo uses one media-first layout and component language in two themes:

- **Midnight Cinema** is the default dark theme. Deep ink surfaces let photos
  and short videos stand out.
- **Soft Gallery** uses a warm off-white page, white cards, soft shadows, and
  an airy feel.

The theme control offers Light, Dark, and System. The selection is persisted as
`reelo-theme`; the initial document script applies it before React renders.

## Color tokens

Values below are HSL components for `hsl(var(--token))`. The accent token
includes its alpha channel. These values are also previewed at `/design`.

| Token                      | Soft Gallery (light) | Midnight Cinema (dark) |
| -------------------------- | -------------------- | ---------------------- |
| `--background`             | `40 20% 98%`         | `240 20% 5%`           |
| `--foreground`             | `240 20% 8%`         | `240 10% 96%`          |
| `--card`                   | `0 0% 100%`          | `240 15% 8%`           |
| `--card-foreground`        | `240 20% 8%`         | `240 10% 96%`          |
| `--popover`                | `0 0% 100%`          | `240 15% 8%`           |
| `--popover-foreground`     | `240 20% 8%`         | `240 10% 96%`          |
| `--muted`                  | `240 14% 95%`        | `240 10% 14%`          |
| `--muted-foreground`       | `240 5% 42%`         | `240 6% 62%`           |
| `--border`                 | `240 12% 90%`        | `240 10% 16%`          |
| `--input`                  | `240 12% 90%`        | `240 10% 16%`          |
| `--primary`                | `262 80% 55%`        | `262 83% 62%`          |
| `--primary-foreground`     | `0 0% 100%`          | `0 0% 100%`            |
| `--secondary`              | `240 14% 95%`        | `240 10% 14%`          |
| `--secondary-foreground`   | `240 20% 8%`         | `240 10% 96%`          |
| `--accent`                 | `262 80% 55% / 0.1`  | `262 83% 62% / 0.15`   |
| `--accent-foreground`      | `262 80% 45%`        | `262 90% 80%`          |
| `--destructive`            | `0 75% 50%`          | `0 80% 60%`            |
| `--destructive-foreground` | `0 0% 100%`          | `0 0% 100%`            |
| `--ring`                   | `262 80% 55%`        | `262 83% 62%`          |
| `--brand-from`             | `262 80% 55%`        | `262 83% 62%`          |
| `--brand-to`               | `335 80% 55%`        | `335 85% 60%`          |
| `--radius`                 | `1rem`               | `1rem`                 |

Tailwind maps these semantic tokens to utilities such as `bg-background`,
`text-muted-foreground`, `border-border`, and `bg-primary`.

## Utilities

- `.bg-brand-gradient` and `.text-brand-gradient` apply the 135-degree brand
  gradient. Reserve it for the wordmark, primary buttons, the Create action,
  and new-post avatar rings.
- `.glass` is a translucent, blurred navigation or overlay surface. It uses
  white with a subtle dark border in light mode and translucent background with
  a subtle white border in dark mode.
- `.surface-card` is the standard rounded card surface. Light mode adds a soft
  shadow and hover elevation; dark mode avoids shadows.
- `.media-frame` provides rounded, clipped media with a low-contrast ring.
- `.shimmer` is for loading placeholders only. It sweeps a theme-aware neutral
  highlight across a muted surface.
- `.animate-heart-pop` and `.animate-fade-up` are short, purposeful entrance
  accents; do not apply them to every element in a repeated feed.
- `.auth-wash` adds a very subtle violet/pink radial wash to light auth pages;
  dark mode has no wash.
- A global `:focus-visible` rule provides a 2px ring and 2px offset.

## Component rules

- Use the gradient only for the logo, primary buttons, the Create action, and
  new-post avatar rings. Active navigation uses the accent token. Keep auth
  artwork to softly blurred solid violet/pink orbs and solid collage tiles.
- Use semantic shadcn-style components and token classes rather than hardcoded
  gray values. Cards, inputs, and navigation surfaces transition between themes.
- Primary buttons are rounded pills with a white label. They apply a subtle
  15% black tint to the specified brand gradient stops to preserve AA contrast;
  the token values and logo gradient are unchanged.
- Inputs and textareas use comfortable padding, a muted surface, and a visible
  primary focus ring. Every control needs an associated label or an accessible
  name.
- Icon-only controls must have an `aria-label`; decorative icons use
  `aria-hidden="true"`.
- Use `GradientAvatar` for profile images, the provided skeleton variants for
  loading profiles/posts, and `EmptyState` when a collection has no content.

## Application shell and authentication

- Authenticated routes share a 260px glass sidebar at desktop sizes and a
  compact glass header plus safe-area-aware bottom navigation on mobile.
  Active desktop links use the accent surface; mobile icons use primary.
- Keep feed content centered at `max-w-xl`, with bottom safe-area padding on
  mobile so it clears the fixed navigation.
- Login and registration sit outside the shell. Their desktop story panel uses
  restrained solid-color orb lighting and a three-tile collage; the form stays
  on a semantic card surface. On mobile, the story panel collapses to a compact
  logo and subtle ambient color.
- Auth form feedback is inline for validation and sent through Sonner for
  server outcomes. Password confirmation is client-only and is not sent to the
  API.
- Session loading uses a pulsing wordmark. Route transitions respect reduced
  motion; the error boundary and not-found state provide a clear recovery path.

## Accessibility and contrast

- Target WCAG AA contrast (4.5:1 for normal text). Check text against the
  rendered surface, including translucent accents and gradients.
- The specified muted-foreground colors measure 5.47:1 (light) and 6.94:1
  (dark) against their page backgrounds. White against the primary token
  measures 6.30:1 (light) and 4.80:1 (dark).
- White text on the original brand gradient's pink endpoint measures 4.07:1
  (light) and 3.59:1 (dark). Therefore, only primary button backgrounds receive
  the documented black tint; this keeps the minimum white-text contrast across
  the full gradient at 5.37:1 (light) and 4.78:1 (dark). Other brand-gradient
  uses do not carry text.
- Preserve visible keyboard focus, semantic heading order, labeled fields,
  keyboard-operable menus/dialogs, and reduced visual noise. Do not rely on
  color alone to communicate validation or state.

## Verification route

Visit `/design` to inspect the token swatches and component library in light
and dark side by side. The route is a temporary visual QA surface and is not
linked from the main navigation.
