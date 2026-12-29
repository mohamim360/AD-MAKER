import { clerkMiddleware } from "@clerk/nextjs/server";

/** The only pages for signed out visitors. A new page is closed until it is added here. */
const openPaths = ["/sign-in", "/sign-up", "/pricing"];

function isOpen(pathname: string) {
  return openPaths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

/**
 * Sends signed out visitors to sign in before a page renders. It only saves time:
 * every page, action and route checks the user itself, in `lib/auth.ts`.
 */
export default clerkMiddleware(async (auth, request) => {
  // Server actions are POST requests. They and the API answer for themselves.
  const isVisit = request.method === "GET" || request.method === "HEAD";
  const { pathname } = request.nextUrl;
  if (!isVisit || pathname.startsWith("/api/") || isOpen(pathname)) return;

  const { isAuthenticated, redirectToSignIn } = await auth();
  if (!isAuthenticated) return redirectToSignIn();
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
