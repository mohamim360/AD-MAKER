import type { LocalizationResource } from "@clerk/shared/types";

/** Clerk's texts in our words. Anything left out keeps Clerk's own English. */
export const words: LocalizationResource = {
  formFieldInputPlaceholder__emailAddress: "Email address",
  formFieldInputPlaceholder__password: "Password",
  formFieldInputPlaceholder__signUpPassword: "Password",
  formFieldInputPlaceholder__firstName: "First name (optional)",
  formFieldInputPlaceholder__lastName: "Last name (optional)",
  signIn: {
    start: {
      title: "Continue with AdMaker",
      subtitle: "Sign in to create, edit, and generate product ads with AI.",
      actionText: "New to AdMaker?",
      actionLink: "Sign up",
    },
    password: { subtitle: "Enter the password for this account." },
    emailCode: { subtitle: "Enter the code we sent to your email." },
    emailCodeMfa: { subtitle: "Enter the code we sent to your email." },
  },
  signUp: {
    start: {
      title: "Create your AdMaker account",
      subtitle: "Start creating polished product ads in minutes.",
      actionText: "Already have an account?",
      actionLink: "Sign in",
    },
    emailCode: { subtitle: "Enter the code we sent to your email." },
  },
};
