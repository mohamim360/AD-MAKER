# 01 · Design system

Status: done

<!-- review → approved → done, or dropped. Only the user approves. -->

**Request:** Build the design system exactly as shown in the attached image. Turn every color, font, size, radius, and glow into theme tokens, and every element into a reusable component with its stairs. Then add a page that shows them all. In development only, so we can compare it with image on desktop and phone. @prompt-assets/admuse-design-system.png

("stairs" is read as "states".)

## Goal

Every later AdMuse screen can be built from tokens in `app/globals.css` and components in `components/ui/`. In development, `/design-system` shows all of them in the layout of the design image, followed by every component in every state, so they can be compared with the image at 1440 px and 390 px. The page does not exist in production.

## Out of scope

- The real home, sign in, pricing, profile and studio pages. The other five images were only used to check that the parts will fit them.
- Clerk theming, real credits, real navigation. The page passes sample props.
- Dark mode. No design shows it, so the starter's dark mode CSS is removed.
- Components that appear only in other designs (chat bubble, chat row, price card, thumbnail picker).

## Decisions

Answered by the user:

- Decision: the display font is **Kode Mono**, because the image draws cut-corner letters with a flat-topped A, although its label says Space Grotesk. Inter is the body font.
- Decision: the five palette colors use the **printed hex codes**, because they are the written spec. The painted swatches are slightly darker.
- Decision: photos are **cropped from the design image**. They are placeholders, low resolution (the portrait is 446 px wide), and used only on this page.
- Decision: icons come from **lucide-react 1.96.0**, pinned, because its thin outlines match and only the icons used are bundled.

Defaults picked:

- Decision: the typography panel says "Kode Mono (Display)", because the page should name the font it really uses. This is the one deliberate copy change.
- Decision: the page has two parts. Part 1 copies the image. Part 2, "States", shows every state and the true type sizes, because the image has no states.
- Decision: in part 1 the H1 and H2 samples and the spacing squares keep their drawn sizes. The image draws "48" at 32 px and the "8" square at 18 px. The tokens hold the labelled values and part 2 shows them at true size.
- Decision: the page is kept out of production with the file name `page.dev.tsx` and `pageExtensions`, because then the route, its code and its photos are never built. `notFound()` would still ship a route.
- Decision: Tailwind's default colors, radii, text sizes and shadows are cleared in `@theme`, because then an off-system class such as `bg-red-500` does nothing.
- Decision: hover, focus, pressed, disabled, loading and error looks are derived from the palette, because no design shows them. The only new hue is a red for errors.
- Decision: the focus ring is ink, because teal on cream is too faint to see.
- Decision: controls are 38 px high as drawn, and 44 px on touch screens, because 38 px is a small tap target.
- Decision: the paper grain in the image is left out, because it looks like image noise and is barely visible.

## Context

- Image: `prompt-assets/admuse-design-system.png`, 1448 by 1086 px, so 1 image px is treated as 1 CSS px. Values were measured from its pixels.
- Repo: bare Create Next App. Lint, types and build passed before any change.
- Docs in `node_modules/next/dist/docs/app/`: `getting-started/fonts.md`, `getting-started/css.md`, `api-reference/components/font.md`, `api-reference/functions/not-found.md`, `api-reference/config/next-config-js/pageExtensions.md`.
- Versions: Next 16.5.3, React 19.3.1, Tailwind 4.3.3 through `@tailwindcss/turbopack`, Node 24.

## Design

- **Principle:** one source of truth. A value is defined once as a token, a component is the only place that combines tokens, and pages only combine components.
- **Data:** none.
- **Flow:** static page. No [transaction] and no [network call]. Fonts are downloaded at build time by `next/font`.
- **Invariants:** none of the ten are touched. The rule "no raw colors, fonts or radii anywhere else" starts here.
- **Failure modes:** the font download can fail at build with no network, and the build then stops with an error. An icon-only control without a name is prevented by a required `label` prop.
- **Trade-offs:** plain Tailwind class maps per component, over a variant library or shadcn/ui. The variants are few, and there is no extra dependency to restyle.

### Color tokens

| Token | Value | Use |
|---|---|---|
| `cream` | `#FAF6ED` | page and panel background |
| `ink` | `#0B0F1A` | text, primary button, active header tab, frame corners |
| `mint` | `#CDEFE4` | Pro pill, selected ratio, icon tile, spacing squares |
| `teal` | `#6ECFC0` | checkbox, status dot, glows |
| `yellow` | `#FFD45C` | action button, active side nav item |
| `brand` (proposed) | `#00C3B6` | logo mark, small bolt |
| `mint-soft` (proposed) | `#DBEFE2` | ghost button |
| `sage` (proposed) | `#EBEFE6` | credits pill, Free pill |
| `muted` (proposed) | `#565B61` | placeholder and helper text |
| `line-strong` (proposed) | `#4E525C` | button, input and card outlines |
| `line` (proposed) | `#8D8F94` | panel and header outlines, vertical dividers |
| `line-soft` (proposed) | `#D8D7D2` | soft pills, icon buttons, decorative arcs |
| `barcode` (proposed) | `#B8B7B5` | barcode |
| `danger` (proposed) | `#B42318` | errors only |

Hover and pressed shades are `color-mix` tokens made from these (`ink-hover`, `yellow-hover`, `mint-hover`), never written inside components.

### Type tokens

| Token | Size / line | Weight | Font |
|---|---|---|---|
| `text-display` | 80 / 77 px, tracking -0.06em | 700 | Kode Mono, uppercase |
| `text-h1` | 48 / 52 px, tracking -0.06em | 700 | Kode Mono |
| `text-h2` | 24 / 28 px, tracking -0.06em | 600 | Kode Mono |
| `text-body` | 16 / 24 px | 400 | Inter |
| `text-label` | 16 / 20 px, tracking -0.06em | 500 | Kode Mono, uppercase (buttons, tabs) |
| `text-pill` | 15 / 20 px, tracking -0.06em | 500 | Kode Mono, uppercase |
| `text-small` | 13 / 18 px | 400 | Inter |
| `text-eyebrow` | 19 / 24 px, tracking 0.2em | 400 | Kode Mono, uppercase |

Display drops to 48 px on phones. Tracking is tuned against the image in step 6, because Kode Mono is wider than the drawn letters.

### Size, radius and glow tokens

- Spacing: base 8 pt. Named steps 8, 16, 24, 32, 48. Half step 4 for icon gaps.
- Heights: header 75, button and input 38 (44 on touch), side nav item 32 (44 on touch), pill 32, icon button 46 by 40, round button 50 and 32, checkbox 22, icon tile 56.
- Radius: `check` 4, `tile` 12 (icon tile, icon button, input), `panel` 16 (panels, cards, swatches, photos), `header` 24, `pill` full.
- Lines: 1 px outlines, 2 px frame corners with 27 px arms and an 8 px corner radius.
- Glow: `streak`, a teal ellipse about 170 by 26 px, blur 10 px, turned about -55 degrees, fading to clear at both ends. `underline`, an 80 by 3 px teal line fading right.

### Components and states

All in `components/ui/`. "Common" means default, hover, pressed, focus and disabled.

| Component | Variants | States |
|---|---|---|
| `Logo` | mark and wordmark, mark only | default |
| `Button` | primary, action, secondary, ghost, optional icon, can be a link | common, loading |
| `IconButton` | square, round, `label` required | common |
| `Pill` | mint, sage, outline, soft, with icon or dot | default |
| `ChoicePill` | ratio choice, a real radio group | common, selected |
| `Input` | leading icon | common, filled, error with message |
| `PasswordInput` | show and hide button | as Input, hidden, shown |
| `Checkbox` | with label | common, checked, error |
| `Panel` | title, optional title note | default |
| `ActionCard` | icon tile, title, text, arrow | common except disabled |
| `ImageTile` | any ratio | loaded, empty |
| `NavItem` | side nav, header tab | common except disabled, active |
| `Header` | tabs, credits, bell, avatar | signed in, signed out, each tab active |
| `Avatar` | photo, initials | default |
| `Swatch` | color, name, hex | default |
| `Divider` | horizontal, vertical | default |
| `Frame` | four corner brackets around content | default |
| `Barcode` | horizontal, vertical | default, hidden from screen readers |
| `Glow` | streak, underline | default, hidden from screen readers |

Only `PasswordInput` needs client code. The rest are server components.

### Page layout, part 1

At 1448 px, gutter 24 px, row gap 21 px:

1. **Header**, 1400 by 75. Logo at left. STUDIO (cube) and PRICING (tag, active: ink pill, white text) in the middle. At right: a sage pill with a bolt and "240 CREDITS", a round bell button, the avatar and a chevron.
2. **Hero**, 262 high, frame corners at its four edges. "DESIGN SYSTEM" on two lines, with "THE VISUAL LANGUAGE OF ADMUSE" below. Two teal streaks, a faint circle and a faint diagonal line behind. Portrait 446 by 247. Links COMPONENTS, TOKENS, PATTERNS, GUIDELINES with the teal underline, and a vertical barcode at the far right.
3. **Color palette** (575 wide, five swatches about 94 by 80 with name and hex) and **Typography** (796 wide: a large "Aa", the two font descriptions, the size samples, split by vertical dividers). 208 high.
4. **Buttons** (390), **Pills / Tags** (308), **Form elements** (317), **Cards / Containers** (319). 211 high.
   - Buttons, two columns: PRIMARY with sparkles, ACTION with bolt, SECONDARY, EXPORT with download, GHOST, ADD with plus.
   - Pills: PRO with bolt, FREE, NEW; AI ENHANCED with dot, GENERATED with cube; 1:1 selected, 4:5, 16:9.
   - Form: "Email address" with mail icon, a filled password with lock and eye, "Remember me" checked.
   - Card: image icon on a mint tile, "Generate Ad", "Create product ads with AI.", round arrow.
5. **Image styles** (400, three photos 131, 110 and 97 wide by 136 high), **Navigation** (280: Home active, Plan & Billing, Preferences, Sign Out), **Other elements** (329: upload, download, edit, delete and like buttons, divider, frame, barcode), **Spacing (8PT SYSTEM)** (325: squares drawn 18, 28, 39, 52, 75 px, labelled 8, 16, 24, 32, 48). 206 high.

Phone layout, derived because no phone design exists:

- One column with a 16 px gutter. Buttons and choice pills keep their columns.
- The header becomes two rows: logo, credits as a number, bell and avatar, then the two tabs at equal width. The chevron is hidden.
- The hero stacks title, portrait, links. The right streak and the vertical barcode are hidden.
- Swatches wrap to three and two. The typography dividers become horizontal.

## Cost

0 generations and 0 Cloudinary credits.

## Steps

Commits go on a new branch, `design-system`, and are not pushed. The user's own uncommitted edits to `AGENTS.md` are left out of them.

- [x] 1. Add `lucide-react` 1.96.0, the `typecheck` script and the `pageExtensions` setting. (check: types pass, the starter page still loads)
- [x] 2. Write the tokens in `app/globals.css`, load both fonts in `app/layout.tsx`, set the AdMuse title, and restyle the starter home page as a plain AdMuse placeholder, because its classes stop working. (check: both fonts load, and a computed color matches its token)
- [x] 3. Build Button, IconButton, Pill, ChoicePill, Input, PasswordInput, Checkbox. (check: lint and types pass)
- [x] 4. Build the remaining components. (check: lint and types pass)
- [x] 5. Crop the four photos and the avatar from the image into `app/design-system/_photos/`. (check: no cream edges visible)
- [x] 6. Build part 1 and compare it with the image at 1448 and 1440 px. Fix and repeat. (check: listed differences are only the accepted ones)
- [x] 7. Build part 2 with every state in the table. (check: every row of the table is on the page)
- [x] 8. Build the 390 px layout. (check: no sideways scroll, touch controls are 44 px)
- [x] 9. Run the whole Verification section. (check: all pass)

## Files

- Create: `components/ui/*.tsx` (one file per component above), `app/design-system/page.dev.tsx`, `app/design-system/_photos/*`
- Change: `app/globals.css`, `app/layout.tsx`, `app/page.tsx`, `next.config.ts`, `package.json`, `package-lock.json`, `prompts/README.md`

## Acceptance criteria

- WHEN a developer opens `/design-system` under `npm run dev` THE APP SHALL show every element of the image in the same place, with the same copy apart from the font name.
- WHEN the app is built for production THE APP SHALL answer 404 for `/design-system` and ship none of its photos.
- WHEN a component is used THE APP SHALL take every color, font, size, radius and glow from a token.
- WHEN a control is reached by keyboard THE APP SHALL show an ink focus ring.
- WHEN the page is 390 px wide THE APP SHALL not scroll sideways.

## Verification

- `npm run lint`, `npm run typecheck` and `npm run build` pass, run side by side.
- Screenshots at 1440 and 390 px, taken with the installed Chrome because the Playwright MCP is not connected. The 1440 px one is compared with the image panel by panel.
- Hover, focus and pressed are forced in the browser and captured.
- A search for raw hex colors, `rgb(` and Tailwind arbitrary color values in `app/` and `components/` finds them only in `globals.css`.
- Text contrast is computed for each text and background pair, with a target of 4.5 to 1.
- **Proof of the principle:** change `--color-yellow` in the running page and confirm that the action button, the active nav item and the swatch all change together.
- **Proof of development only:** after a production build, `next start` answers 404 for `/design-system`, and `.next/static` holds none of the photos.

## Risks and open questions

- `pageExtensions` with a development-only extension is untested here. If it misbehaves, the fallback is `notFound()` outside development, and the route then exists but answers 404.
- Kode Mono is close to the drawn letters but not identical, so letter widths will differ slightly.
- White on teal in the checkbox tick is low contrast (under 2 to 1). It follows the design. An ink tick would be clearer.
- `AGENTS.md` says yellow is only for the main action, but the image also uses it for the active side nav item. This plan follows the image and proposes updating that line at close-out.

## Result

Shipped: the tokens in `app/globals.css`, 19 components in `components/ui/`, and `/design-system` in development only. Lint, types and build pass. In a production build the route answers 404 and none of its code or photos are in the output.

Different from the plan:

- `line` is `#737980`, not `#8D8F94`. The first reading was blurred by antialiasing and looked too pale.
- The streak and underline use a new `glow` color, a mix of teal and brand, because plain teal looked washed out.
- Added type tokens: `tab`, `pill-sm`, `logo`, `caption` and `micro`. Panel titles are bold, as drawn, while the `h2` token stays semibold, as labelled.
- `Pill` has a `size`, because a padding class passed in from outside loses to the component's own.
- On phones the single streak sits at the right of the title, because at the left it crossed the letters.
- States are pinned on the page with a `data-show` attribute that the hover, pressed and focus styles also listen to.
- The work landed in two commits instead of one per step.

Accepted differences from the image: Kode Mono is evenly spaced, so some words are wider or narrower. The palette is slightly lighter, because the printed codes were chosen. The header tabs sit about 40 px further left, and their place also differs between the designs. The barcode pattern and the tiny code beside it are made up.

One prompt that would have done it: "Build the design system in this image as Tailwind tokens and components with hover, pressed, focus, disabled, loading and error states. Use Kode Mono and Inter, the printed hex codes, lucide icons and photos cropped from the image. Show it all on a development-only page."

## What we learned

A design system is one source of truth with one direction of flow: tokens feed components, and components feed pages. The proof is changing one token and watching the button, the nav item and the swatch change together. A design image can contradict itself, so measure it and settle the conflicts before building.
