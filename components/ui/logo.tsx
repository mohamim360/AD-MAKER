import { cx } from "./cx";

type LogoProps = {
  markOnly?: boolean;
  /** For on top of a photo. */
  white?: boolean;
  className?: string;
};

export function Logo({ markOnly = false, white = false, className }: LogoProps) {
  return (
    <span className={cx("inline-flex items-center gap-2 lg:gap-4.5", className)}>
      <svg
        viewBox="0 0 65 30"
        className={cx(
          "w-auto shrink-0",
          white ? "h-5.5 fill-white" : "h-4.5 fill-brand sm:h-5.5 lg:h-7.5",
        )}
        role={markOnly ? "img" : undefined}
        aria-label={markOnly ? "AdMaker" : undefined}
        aria-hidden={markOnly ? undefined : true}
      >
        <circle cx="9" cy="9" r="9" />
        <path d="M18 30V20C18 8 27 0 41 0V10C41 22 32 30 18 30Z" />
        <path d="M41 30V20C41 8 50 0 65 0V15C59 15 57.5 18 56 22C54 27 49 30 41 30Z" />
      </svg>
      {!markOnly && (
        <span className="font-display text-tab font-bold sm:text-h2 lg:text-logo">
          AdMaker
        </span>
      )}
    </span>
  );
}
