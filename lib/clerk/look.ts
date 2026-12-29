import type { SignIn } from "@clerk/nextjs";
import type { ComponentProps } from "react";

/*
 * How Clerk's components look. Colors, fonts and corners come from the tokens in
 * `app/globals.css`.
 *
 * `look` is for the whole app. Classes on single elements stay with each component,
 * because on the provider they would leak into the account window.
 */

type Look = NonNullable<ComponentProps<typeof SignIn>["appearance"]>;

export const look = {
  cssLayerName: "clerk",
  variables: {
    colorPrimary: "var(--color-ink)",
    colorPrimaryForeground: "var(--color-white)",
    colorBackground: "var(--color-cream)",
    colorForeground: "var(--color-ink)",
    colorMuted: "var(--color-sage)",
    colorMutedForeground: "var(--color-muted)",
    colorInput: "var(--color-cream)",
    colorInputForeground: "var(--color-ink)",
    colorBorder: "var(--color-line)",
    colorRing: "var(--color-ink)",
    colorDanger: "var(--color-danger)",
    colorWarning: "var(--color-ink)",
    fontFamily: "var(--font-sans)",
    fontFamilyButtons: "var(--font-sans)",
    borderRadius: "var(--radius-tile)",
  },
};

const pillLink =
  "focus-ring inline-flex h-11 shrink-0 items-center rounded-pill whitespace-nowrap bg-mint-soft px-5 font-display text-label text-ink no-underline transition-colors hover:bg-mint-hover hover:no-underline active:bg-mint-pressed";
const textLink =
  "focus-ring rounded-check text-body text-ink underline underline-offset-4 hover:text-muted";

/** The forms on the sign in and sign up pages. The page around them draws the frame. */
export const formLook: Look = {
  options: {
    elevation: "flush",
    socialButtonsPlacement: "bottom",
    socialButtonsVariant: "blockButton",
    showOptionalFields: true,
  },
  elements: {
    rootBox: "w-full",
    cardBox: "w-full max-w-none overflow-visible rounded-none border-0 shadow-none",
    card: "gap-8 overflow-visible rounded-none border-0 bg-transparent p-0 shadow-none",
    header: "gap-4 text-left",
    headerTitle: "font-display text-logo text-balance sm:text-h1 xl:text-title",
    headerSubtitle: "font-display text-body text-muted text-balance sm:text-lead",
    main: "gap-6",
    // Clerk leaves 32 px between fields. The negative margin brings that to 16.
    form: "gap-9",
    formFieldRow: "-mb-4 flex-wrap gap-x-4 gap-y-2",

    // The label stays for screen readers. The row's link, if any, sits below the field.
    formFieldLabelRow: "order-last justify-end",
    formFieldLabel: "sr-only",
    formFieldHintText: "sr-only",
    formFieldAction: textLink,
    formFieldInput:
      "h-(--field-height) max-h-none rounded-field border border-line bg-cream pr-4 pl-14 text-body text-ink shadow-none placeholder:text-muted hover:border-ink lg:pl-16",
    formFieldInputShowPasswordButton: "focus-ring inset-y-0 my-auto mr-3 size-11 rounded-tile text-ink",
    formFieldInputShowPasswordIcon: "size-6",
    formFieldErrorText: "text-small text-danger",
    formField__identifier: "field-icon-mail",
    formField__emailAddress: "field-icon-mail",
    formField__password: "field-icon-lock",
    formField__newPassword: "field-icon-lock",
    formField__confirmPassword: "field-icon-lock",
    // Side by side only where "First name (optional)" fits.
    formField__firstName: "field-icon-user min-w-58 flex-1",
    formField__lastName: "field-icon-user min-w-58 flex-1",

    formButtonPrimary:
      "focus-ring h-14.5 max-h-none rounded-pill border-0 bg-ink bg-none font-sans before:hidden after:hidden text-lead font-normal tracking-normal text-white normal-case shadow-none transition-colors hover:bg-ink-hover active:bg-ink-pressed",
    buttonArrowIcon: "hidden",
    dividerLine: "bg-line-soft",
    dividerText: "font-display text-body text-muted uppercase",
    socialButtonsBlockButton:
      "focus-ring h-13.5 max-h-none rounded-pill border border-ink bg-cream text-ink shadow-none transition-colors hover:bg-cream-hover active:bg-cream-pressed",
    socialButtonsBlockButtonText: "font-display text-tab",
    socialButtonsProviderIcon: "size-6.5",
    // These name the person's address, so a long one wraps.
    alternativeMethodsBlockButton:
      "focus-ring h-auto max-h-none min-h-13.5 py-2 rounded-pill border border-line bg-transparent text-body text-ink shadow-none hover:bg-cream-hover",
    alternativeMethodsBlockButtonText: "text-body wrap-anywhere whitespace-normal",
    alertText: "text-small",

    otpCodeFieldInputs: "gap-2 sm:gap-3",
    otpCodeFieldInput:
      "size-12 max-h-none rounded-tile border border-line text-h2 text-ink sm:size-14",
    formResendCodeLink: textLink,
    identityPreview: "justify-start border-0 bg-transparent p-0 shadow-none",
    identityPreviewText: "text-body text-ink",
    identityPreviewEditButton: "focus-ring rounded-check text-ink",
    backLink: textLink,

    footer: "bg-transparent bg-none",
    footerAction: "items-center gap-4 p-0",
    footerActionText: "font-display text-body text-muted sm:text-tab",
    footerActionLink: pillLink,
  },
};

/** The account row in the studio sidebar and the menu it opens. */
export const menuLook: Look = {
  elements: {
    rootBox: "w-full",
    userButtonTrigger:
      "focus-ring h-14 w-full rounded-panel p-2 pr-10 shadow-none transition-colors hover:bg-cream-hover active:bg-cream-pressed",
    // Clerk puts the name first and the photo after it.
    userButtonBox: "w-full min-w-0 flex-row-reverse justify-end gap-3.5",
    userButtonOuterIdentifier: "min-w-0 truncate p-0 text-body font-medium tracking-tight text-ink",
    userButtonAvatarBox: "size-10 shrink-0",
    // As wide as the phone drawer's content, or the drawer cuts it off.
    userButtonPopoverCard:
      "w-72 max-w-[calc(88vw-2rem)] rounded-panel border border-line-strong shadow-none",
    userButtonPopoverMain: "bg-cream shadow-none",
    userButtonPopoverActionButton: "min-h-11 text-body text-ink",
    userPreviewMainIdentifier: "text-body text-ink",
    userPreviewSecondaryIdentifier: "text-small text-muted",
    userButtonPopoverFooter: "bg-cream bg-none",
  },
};
