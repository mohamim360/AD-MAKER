import type { UIProviderProps } from "@clerk/nextjs/preview";
import type { LocalizationResource } from "@clerk/shared/types";

/** Clerk's texts in our words. Anything left out keeps Clerk's own English. */
export const words: LocalizationResource = {
  formFieldInputPlaceholder__emailAddress: "Email address",
  formFieldInputPlaceholder__password: "Password",
  formFieldInputPlaceholder__signUpPassword: "Password",
  formFieldInputPlaceholder__firstName: "First name (optional)",
  formFieldInputPlaceholder__lastName: "Last name (optional)",
  formFieldInputPlaceholder__organizationName: "Team name",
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
    // People with an invitation start here, because their email is known.
    continue: { title: "Almost there", subtitle: "Fill in what’s missing to continue." },
    emailCode: { subtitle: "Enter the code we sent to your email." },
  },
  // The studio says "team" where Clerk says "organization".
  createOrganization: { title: "Create a team", formButtonSubmit: "Create team" },
  organizationProfile: {
    navbar: { title: "Team", description: "Manage your team." },
    start: { profileSection: { title: "Team profile" } },
    profilePage: {
      title: "Update team",
      successMessage: "The team has been updated.",
      dangerSection: {
        leaveOrganization: {
          title: "Leave team",
          messageLine1: "Are you sure you want to leave this team? You will lose its chats and ads.",
          messageLine2: "An admin has to invite you again to undo this.",
          successMessage: "You have left the team.",
        },
        deleteOrganization: { title: "Delete team" },
      },
    },
    invitePage: { title: "Invite people" },
  },
  unstable__errors: {
    already_a_member_in_organization: "{{email}} is already in this team.",
    organization_membership_quota_exceeded:
      "This team is full. Remove someone or an invitation first.",
  },
};

/** The same words for the menu, which is a preview and has its own set. */
export const menuWords: NonNullable<UIProviderProps["localization"]>["overrides"] = {
  userButton: {
    organizations: {
      personal: "Personal",
      notSelected: "No team open",
      loading: "Loading teams…",
    },
    manage: {
      invite: "Invite people",
      settings: "Settings",
      organization: "Manage team",
      createOrganization: "Create a team",
    },
  },
};
