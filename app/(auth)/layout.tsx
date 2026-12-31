import { Header } from "@/components/ui/header";
import { headerLinks } from "@/lib/links";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto flex w-full max-w-[1448px] flex-1 flex-col px-4 pt-4 pb-10 lg:px-6.5 lg:pt-5 lg:pb-12.5">
      {/* Loading the studio early would remember its "sign in first" answer, and
          then send people back here right after they sign in. */}
      <Header hrefs={headerLinks} prefetch={false} />
      <main className="mt-8 flex flex-1 flex-col lg:mt-18 lg:px-8.5">{children}</main>
    </div>
  );
}
