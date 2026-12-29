import { Logo } from "@/components/ui/logo";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
      <h1>
        <Logo />
      </h1>
      <p className="text-body text-muted">AI product ad studio.</p>
    </main>
  );
}
