import { StudioPanel } from "./studio-panel";

const block = "animate-pulse rounded-panel bg-sage motion-reduce:animate-none";

export function SidebarFallback() {
  return (
    <>
      <div className="h-15.5 lg:hidden" />
      <StudioPanel label="Loading chats" className="max-lg:hidden">
        <div className="grid gap-4 px-3 pt-10.5">
          <div className={`h-12 ${block}`} />
          {[1, 2, 3, 4].map((row) => (
            <div key={row} className={`h-16.5 ${block}`} />
          ))}
        </div>
      </StudioPanel>
    </>
  );
}

export function WorkspaceFallback() {
  return (
    <>
      <StudioPanel label="Loading" omit="top-left">
        <div className="grid gap-8 pt-4 lg:px-4">
          <div className={`h-8 w-64 ${block}`} />
          {[1, 2, 3].map((row) => (
            <div key={row} className={`h-18 ${block}`} />
          ))}
        </div>
      </StudioPanel>
      <StudioPanel label="Loading preview" className="max-lg:hidden">
        <div className={`mx-3 mt-8.5 aspect-4/5 min-h-0 ${block}`} />
      </StudioPanel>
    </>
  );
}
