# 03 · Sign in and sign up

Status: done

<!-- review → approved → done, or dropped. Only the user approves. -->

**Request:** @prompt-assets/admuse-signin.png @prompt-assets/admuse-signup.png Add sign in and sign up with Clerk using Clerk skills. Build both pages from the attached design with Clerk's own components style with our tokens, with email and password, and continue with Google. Then send sign out visitors to sign in on every page. Expect pricing. Check the user again inside every server action, and add an account menu at the bottom of the sidebar.

("Expect pricing" is read as "except pricing", and "sign out visitors" as "signed out visitors".)

## Goal

A visitor creates an AdMaker account with an email and password or with Google, signs in, and lands in the studio or on the page they first asked for. Every page except sign in, sign up and pricing asks for an account, and the server checks it again on every page, route and action. The bottom of the studio sidebar shows who is signed in, with Manage account and Sign out. It works at 1440 px and 390 px.

## Out of scope

- The pricing page. `/pricing` is open to visitors, and stays a 404 until its plan is built.
- The profile page from `admuse-profile.png`. Manage account opens Clerk's own window for now.
- The `User` row, because there is no database yet. It comes with the first write, in the database plan.
- Plans, billing and real credits.
- Production Clerk keys and our own Google credentials.

## Decisions

Answered by the user:

- Decision: sign in asks for the **email first, then the password**, because that is how Clerk's form works. Showing both would mean revealing a hidden row that the Tab key skips and screen readers can't see.
- Decision: sign up asks for **first and last name, both optional**, side by side where the design has Full name.
- Decision: **no Terms checkbox** yet, because the two pages it links to don't exist. It is one Clerk setting later (`compliance.legal_consent`).
- Decision: the **avatar and arrow leave the studio header**, so there is one account menu.

Needs approval with this plan, because it changes things outside the code:

- Decision: turn off `organization_settings.force_organization_selection` in the Clerk development app. It is on today, so every new user would be stopped at "choose an organization" and count as signed out until they made one. AdMaker sells to single users. Clerk's preview accepts the change, and it touches only this field.
- Decision: create two test users in the development app, `ada+clerk_test@example.com` and `max+clerk_test@example.com`, and delete them at the end. The app has 0 users today. Clerk sends no real email to `+clerk_test` addresses, and their code is always 424242.
- Decision: move the Clerk keys from `.env.local` to `.env`, without printing them, because the project rules keep all secrets there.

Defaults picked:

- Decision: the account menu is Clerk's `<UserButton showName />`, because the request asks for Clerk's own components. It already has Manage account and Sign out.
- Decision: the account menu takes the place of the barcode at the bottom of the sidebar. The other panel keeps its barcode.
- Decision: signed in visitors to `/` go to `/studio`, because `/` is only a placeholder.
- Decision: `/design-system` also asks for an account in development, because the request says every page except pricing.
- Decision: in development every account gets its **own copy** of the five sample chats, so the studio still shows every state, and two accounts can prove that nobody sees another's chats.
- Decision: the studio still answers "not found" in production, because its ads are samples and would look real there. That guard moves from `lib/auth.ts` to the sample store, and goes away with it.
- Decision: the photo is hidden on phones, so the form is on the first screen.
- Decision: the photos are `samples (5).png` (perfume) and `samples (6).png` (headphones) from `public/samples`, the same pictures the designs use. They are saved as smaller JPGs, and the originals stay as they are.
- Decision: the password rule stays at Clerk's setting, 15 characters or more and not found in known leaks.
- Decision: pin `@clerk/nextjs` to exactly 7.15.3, like every other package here.

## Context

- Images: `prompt-assets/admuse-signin.png` and `admuse-signup.png`, 1448 by 1086 px, 1 image px is 1 CSS px. Values below were measured from their pixels.
- Repo at the start: branch `studio`, with uncommitted Clerk setup by the user (`@clerk/nextjs` 7.15.3, `<ClerkProvider>` in `app/layout.tsx`, a bare `proxy.ts`, and unstyled `/sign-in` and `/sign-up` pages). All six studio actions already call `requireUserId()` first, but it returns the sample user.
- Clerk app: "AD_Maker" (`app_3O7vHezJmJ00BXmNhg41m3boH0a`), development only. Email and password are on, email codes verify an address, and Google is on with Clerk's shared test credentials.
- Skills: `clerk-setup`, `clerk-nextjs-patterns`, `clerk-custom-ui`.
- Next.js docs, in `node_modules/next/dist/docs/app/`: `guides/authentication-with-cache-components.md`, `api-reference/file-conventions/proxy.md`.
- Clerk docs: https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/overview (and its options, variables and bring your own CSS pages), https://clerk.com/docs/guides/development/upgrading/upgrade-guides/migrate-from-create-route-matcher, https://clerk.com/docs/nextjs/reference/components/user/user-button, https://clerk.com/docs/guides/customizing-clerk/localization
- Clerk source: `@clerk/nextjs` 7.15.3 in `node_modules`, and `@clerk/ui` 1.48.0, read outside the project.
- Facts from them:
  - `createRouteMatcher` is deprecated, so the proxy compares paths itself.
  - Reading the session must sit inside `<Suspense>`, and so must `<SignIn />` and `<SignUp />` on catch-all routes.
  - `auth().redirectToSignIn()` works in pages and actions and remembers the page to return to. In a route handler it would answer a `fetch` with the sign in page, so routes answer 404 instead.
  - A redirect inside `<Suspense>` can answer with status 200, because streaming has started. The body then holds the redirect and no data.
  - Tailwind classes only win over Clerk's when Clerk's styles sit in a CSS layer (`cssLayerName`).
  - Clerk draws its menu and account window in `document.body`. Our phone drawer is a native `<dialog>`, and everything outside an open one can't be clicked. `UNSAFE_PortalProvider` moves them inside it.
  - Clerk can't show Remember me or Confirm password. A session lasts 7 days, for everyone.

## Design

- **Principle:** check at the door, and check again at the safe. The proxy turns visitors away early to save them time, but only the check next to the data protects it.
- **Data:** no tables. `Account` loses `name` and `photoUrl`, because Clerk owns them. The sample store keeps one set of chats per user id.
- **Flow (page):** request → `proxy.ts` reads the session → signed out and not on the open list: redirect to `/sign-in` with the way back → otherwise the page runs → `requireUserId()` → data for that user id.
- **Flow (action):** POST → the proxy lets it pass → `requireUserId()` on the first line → zod → `lib/data/chats.ts` with that user id. Signed out, the action stops there and sends the browser to sign in.
- **Flow (sign up):** name, email and password → Clerk emails a code [network call] → the code → signed in → `/studio`. With Google: Google's page → back to `/sign-up/sso-callback` → `/studio`.
- **Flow (sign in):** email → password → `/studio` or the page first asked for. On a new device Clerk also emails a code.
- **Invariants:**
  - 1, ownership. The id now comes from a verified session and never from the browser. Data functions keep `userId` first, and someone else's chat still looks missing.
  - 9, validation. Actions keep the order session, input, ownership.
  - The others are not touched, because there is no money, database or job here.
- **Failure modes:**
  - The proxy is skipped or misconfigured: pages, actions and the route still refuse, and the Verification section proves it.
  - The session ends while the studio is open: the next action goes to sign in, polling gets a 404 and stops. Text typed but not sent is lost.
  - Clerk's script doesn't load: the form area keeps its loading blocks and then says so, with a Try again button. Nothing is exposed.
  - Google is cancelled, or a code or password is wrong: Clerk shows its message in the form, in our error color.
- **Trade-offs:** Clerk's components over our own forms. We can't match every drawn field, but password reset, email codes, new device checks and future sign in methods come built and maintained.

### The checks

```ts
// lib/auth.ts
export async function requireUserId(): Promise<string> {
  const { userId, redirectToSignIn } = await auth();
  return userId ?? redirectToSignIn();
}
/** For route handlers, where a redirect would answer a fetch with a web page. */
export async function requireApiUserId(): Promise<string> {
  const { userId } = await auth();
  return userId ?? notFound();
}

// proxy.ts
const openPaths = ["/sign-in", "/sign-up", "/pricing"];
export default clerkMiddleware(async (auth, request) => {
  // Only visits are redirected. Actions (POST) and /api refuse for themselves.
  const visit = request.method === "GET" || request.method === "HEAD";
  const { pathname } = request.nextUrl;
  if (!visit || pathname.startsWith("/api/") || isOpen(pathname)) return;
  const { isAuthenticated, redirectToSignIn } = await auth();
  if (!isAuthenticated) return redirectToSignIn();
});
```

A new page is closed unless it is added to `openPaths`. `isOpen` matches the path itself and anything below it, so `/pricing-old` is not open.

### Styling Clerk

- `ClerkProvider` gets `afterSignOutUrl="/sign-in"`, our words (`localization`), `cssLayerName: "clerk"`, and `variables` that point at tokens: `colorPrimary` ink, `colorBackground` cream, `colorForeground` ink, `colorMutedForeground` muted, `colorBorder` line, `colorDanger` danger, `colorRing` ink, `fontFamily` sans, `borderRadius` tile.
- `app/globals.css` starts with `@layer theme, base, clerk, components, utilities;`.
- `elements` classes go on each component and not on the provider, or they leak into the account window.
- Words live in `lib/clerk/words.ts`, looks in `lib/clerk/look.ts`.

| Part of the design | How Clerk shows it |
|---|---|
| Title and line below | `headerTitle` and `headerSubtitle`, with our text. Later steps show their own title, such as "Check your email" |
| Fields | `formFieldInput`, 1 px `line` outline, label for screen readers only, placeholder in `muted` |
| Icons in fields | lucide shapes (`Mail`, `LockKeyhole`, `User`) drawn by CSS on `formField__identifier`, `__emailAddress`, `__password`, `__firstName` |
| Eye button | built in (`formFieldInputShowPasswordButton`) |
| Main button | `formButtonPrimary`, ink with white Inter text |
| OR line and Google | `dividerRow` and `socialButtonsBlockButton`, below the form (`socialButtonsPlacement: "bottom"`) |
| "New to AdMaker? Sign up" | `footerActionText` and `footerActionLink`, the link as a mint pill |

### Words

- Sign in: pill SIGN IN, "Continue with AdMaker", "Sign in to create, edit, and generate product ads with AI.", card "Turn your products into stunning ads with AI", "New to AdMaker?" Sign up.
- Sign up: pill SIGN UP, "Create your AdMaker account", "Start creating polished product ads in minutes.", card "Turn products into stunning ads", "Already have an account?" Sign in.
- Fields: Email address, Password, First name, Last name. Button: Continue. Then OR, and Continue with Google.

### Layout, desktop

At 1448 px: the existing header without credits, then two halves inside corner brackets, from x 60 to 1389 and y 170 to 1036.

- **Sign in:** form left (x 121 to 637), photo right (x 711 to 1378, y 195 to 1009). The left half has all four brackets, the right half only its two outer ones.
- **Sign up:** mirrored. Photo left (x 73 to 721, y 193 to 1012) with four brackets, form right (x 807 to 1358) with the two outer ones.
- **Form, from the top:** mint pill 45 px high, title 64 px Kode Mono bold with 70 px between lines, line below in 22 px Kode Mono `muted`, fields, button 59 px, OR, Google button 54 px, footer pill 42 px. Fields are 59 px high with a 21 px gap on sign in, and 49 px with a 16 px gap on sign up.
- **Photo:** 32 px corners. On it, 39 px from the right and 59 px from the top, a see-through white card about 228 by 166 px with 20 px corners, Kode Mono text at 22 px and the short teal glow line below.
- **Behind the form:** one thin circle and one diagonal line in `line-soft`.

Proposed tokens, because nothing we have fits: `--text-title` (4rem, line 4.375rem, -0.06em, 700), `--text-lead` (1.375rem, line 1.75rem), `--spacing-field` (3.75rem), `--spacing-field-sm` (3.125rem), `--radius-field` (1.25rem), `--radius-photo` (2rem), `--color-glass` (70% white).

Between 1024 and 1280 px the title drops to `text-h1`, so "AdMaker account" fits.

### Layout, phone

One column with a 16 px gutter: header, pill, title at 32 px, form. No photo, brackets, circle or line. Fields and buttons are at least 44 px high, with 16 px text so iPhones don't zoom in.

### Account menu

- **Desktop:** the last row of the Chats panel, below a divider, where the barcode was. Photo or initial (40 px), name (or email when there is no name), full width, `cream-hover` on hover. The menu opens upward.
- **Phone:** the last row of the chats drawer. The menu and the account window open inside the drawer's `<dialog>`. The drawer's slide must end at `translate: none`, or the account window would be squeezed into the drawer's width.
- While Clerk loads, a `sage` block of the same size holds the place.

## Cost

0 generations and 0 Cloudinary credits. Clerk's development app is free.

## Steps

Commits go on a new branch, `sign-in`, made from `studio`, and are not pushed.

- [x] 1. Commit the user's Clerk setup, with the package pinned. Move the keys to `.env`, add `.env.example` with names only, and let git track it. (check: git ignores `.env`, tracks `.env.example`, and the app starts)
- [x] 2. Turn off forced organization selection. (check: `clerk config pull` shows false, and nothing else changed)
- [x] 3. Write `requireUserId()`, `requireApiUserId()` and the proxy, send `/` to `/studio`, and give each user their own sample chats. (check: signed out, every page but the open ones redirects, and the route answers 404)
- [x] 4. Add the tokens, the CSS layer, Clerk's variables and words, and let `Frame` leave out two corners. (check: the design system page looks as before)
- [x] 5. Build the shared auth layout, the photo side and both pages with their loading blocks. (check: both pages next to their images at 1448 px)
- [x] 6. Style the later steps too: password, email code, new device, forgot password, errors. (check: a screenshot of each)
- [x] 7. Build the account menu, remove the avatar from the header, and drop `name` and `photoUrl` from `Account`. (check: Manage account and Sign out work on desktop and in the phone drawer)
- [x] 8. Compare with the images at 1448 and 1440 px, then 390 px, fix and repeat. (check: only listed differences remain)
- [x] 9. Run the whole Verification section, delete the test users and close out. (check: all pass)

## Files

- Create: `app/(auth)/layout.tsx`, `app/(auth)/_parts/{auth-panel,form-fallback}.tsx`, `app/(auth)/_photos/{perfume,headphones}.jpg`, `app/studio/_parts/account-menu.tsx`, `lib/clerk/{words,look}.ts`, `lib/links.ts`, `.env.example`
- Move: `app/sign-in/` and `app/sign-up/` into `app/(auth)/`. The addresses stay the same.
- Change: `proxy.ts`, `lib/auth.ts`, `app/layout.tsx`, `app/page.tsx`, `app/globals.css`, `app/api/messages/[messageId]/route.ts`, `app/studio/layout.tsx`, `app/studio/_parts/chat-sidebar.tsx`, `components/ui/{header,frame,drawer,pill}.tsx`, `app/design-system/page.dev.tsx`, `app/design-system/_parts/{sheet,states}.tsx`, `lib/data/{types,chats}.ts`, `lib/data/sample/{store,seed,photos}.ts`, `.gitignore`, `package.json`, `package-lock.json`, `prompts/README.md`
- Delete: `lib/data/sample/photos/avatar.png`, because nothing uses it once Clerk supplies the photo.

`app/studio/actions.ts` needs no change. Every action already starts with `requireUserId()`, and that function becomes the real check.

## Acceptance criteria

- WHEN a signed out visitor opens any page except `/sign-in`, `/sign-up` and `/pricing` THE APP SHALL send them to `/sign-in`, and back to that page after they sign in.
- WHEN a signed out request reaches a server action THE APP SHALL change nothing and send the browser to sign in.
- WHEN a signed out request reaches the message route THE APP SHALL answer 404 with no data.
- WHEN someone signs up with an email and password THE APP SHALL verify the email with a code and open `/studio`, with no organization step.
- WHEN someone picks Continue with Google THE APP SHALL open Google's page.
- WHEN a user opens another user's chat THE APP SHALL show the same "not found" page as for a missing chat.
- WHEN a signed in user opens the account menu THE APP SHALL offer Manage account and Sign out, on desktop and phone.
- WHEN a user signs out THE APP SHALL show sign in, and the back button SHALL not bring their chats back.
- WHEN the app runs in production THE APP SHALL not serve sample data.

## Verification

- `npm run lint`, `npm run typecheck` and `npm run build` pass, run side by side.
- Screenshots of both pages, the later steps, and the account menu at 1440 and 390 px, with the installed Chrome.
- One scripted browser run: sign up as Ada with the code 424242, land in `/studio`, start a chat, sign out, open that chat's address, sign in, land on the chat.
- Keyboard only: finish both forms, open the account menu and close it with Escape. Labels are read out.
- **Proof of the principle:** switch the proxy's redirect off for one run, and call everything signed out. `/`, `/studio` and a chat page must contain a redirect and no chat title, all six actions must refuse and leave the store unchanged, and the message route must answer 404. Then switch it back on.
- **Proof of ownership:** sign in as Max and open Ada's new chat, poll its message and try to delete it. All three act as if it doesn't exist, and Ada still has it.
- **Proof for production:** `next start` redirects signed out visitors, and shows signed in ones no sample chat.
- A search finds no raw colors outside `globals.css`, no `createRouteMatcher`, and no action or route without its check.
- By hand, by the user: Continue with Google with a real account, because Google blocks scripted browsers.

## Risks and open questions

- Differences from the images that come from Clerk's components: one field per step on sign in, no Remember me, no Confirm password, two name fields, no Terms checkbox, and Continue instead of Sign In and Create account, because Clerk shares that word between both forms. "Forgot password?" is on the password step.
- Clerk shows "Secured by Clerk" and, in development, a "Development mode" note under the form. Removing the first needs a paid Clerk plan.
- This computer ran out of memory with a dev server and a browser together in plan 02. The pages without data are checked on a production build, and the studio in short development runs.
- Class names such as `formField__identifier` are documented as stable, but the icons depend on the field staying at the top of its row. A Clerk update to the form can shift them.
- Production needs its own Clerk instance, a domain, and our own Google credentials. Clerk's shared ones only work in development.

## Result

Built as planned, on the branch `sign-in`, in small commits and not pushed. No generations were spent.

Every check in Verification passed:

- **Lint, types, build:** all pass. Side by side they ran out of memory once on this computer, so types were run again alone.
- **Journey:** Ada signed up with the code 424242, landed in the studio with no organization step, started a chat, signed out, opened the chat's address, signed in and landed on that chat. After sign out, back showed the sign in form and no chat.
- **Proof of the principle:** with the proxy's redirect off, `/`, `/studio`, two chat pages and `/design-system` sent a signed out visitor to sign in with no data in the answer. All six actions refused, the message route answered 404, and Ada saw exactly the same before and after. The same calls made by Ada worked.
- **Proof of ownership:** Max got "not found" for Ada's chat and its message. Max's `generateAds`, `editAd` and `retryAd` calls were refused, the `selectAd` and `deleteChat` calls did nothing, and Ada's chat was unchanged.
- **Proof for production:** `next start` redirected signed out visitors, and Ada saw no sample chat.
- **Keyboard:** sign in, the code step and the account menu work without a mouse, and Escape gives the focus back to the menu's button.
- **Layout:** no sideways scroll on either page at 320, 390, 768, 1024, 1280 and 1440 px.
- **Google:** the button opens accounts.google.com. Finishing that sign in is for the user, by hand.

Different from the plan:

- `lib/clerk/look.ts` is one file for all looks, and `lib/links.ts` holds the header links that two layouts share.
- `Pill` got the size `xl` for the label above the titles.
- The two name fields stack where "First name (optional)" doesn't fit, which includes 1024 and 1280 px.
- `/design-system` got its own check. At first only the proxy protected it, and the proof caught that.
- The reads in `lib/data/chats.ts` wait for `connection()`. The old `requireUserId()` did that, and it was lost when Clerk replaced its body.

Outside the code: `force_organization_selection` is off in the Clerk development app, the keys are in `.env`, and both test users are deleted.

## What we learned

- **Test the inner check with the outer one off.** With the proxy on, every page looked protected. Only switching it off showed that one page had no check of its own.
- **Prove that a refused call would have worked.** The same calls made by the owner show that a refusal is the check, and not a badly formed request.
- **Reading the session doesn't make a render wait for the visit.** Next.js can render past `auth()` ahead of time, so `connection()` is still needed before the clock.
- **Clerk's sign up can ask scripted browsers to prove they are human**, even with its captcha setting off. `@clerk/testing` is the supported way through, in development only.
- **Clerk's boxes need room to shrink.** A long address on "Forgot password?" pushed the phone page sideways until the column got `min-w-0` and the text could wrap.
- **Plain requests are enough for access checks.** They need far less memory than a browser, and they see exactly what the server sends.
