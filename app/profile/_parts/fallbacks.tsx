import { cx } from "@/components/ui/cx";

const block = "animate-pulse bg-sage motion-reduce:animate-none";

export function PersonFallback() {
  return (
    <div aria-hidden className="flex items-center gap-9.5 @2xl:px-5.5">
      <div className={cx(block, "size-31 shrink-0 rounded-header")} />
      <div className="grid min-w-0 flex-1 gap-3">
        <div className={cx(block, "h-8 w-56 max-w-full rounded-check")} />
        <div className={cx(block, "h-5 w-44 max-w-full rounded-check")} />
        <div className={cx(block, "h-5 w-48 max-w-full rounded-check")} />
      </div>
    </div>
  );
}

/** The plan and the usage. */
export function CardsFallback() {
  return (
    <div aria-hidden className="grid gap-5.5">
      <div className={cx(block, "h-72 rounded-header @2xl:h-32")} />
      <div className={cx(block, "h-72 rounded-header @2xl:h-33")} />
    </div>
  );
}
