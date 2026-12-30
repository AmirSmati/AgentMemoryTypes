import { SidebarTrigger } from "./ui/sidebar";

export function PageHeader({
  title,
  place,
  summary,
}: {
  title: string;
  place?: string;
  summary?: string;
}) {
  return (
    <header className="band pt-4 pb-3 lg:pt-6">
      <div className="-ml-2 flex items-center gap-2">
        <SidebarTrigger className="text-muted-foreground max-md:size-11" />
        <p className="mono text-muted-foreground">{place}</p>
      </div>
      <h1 className="mt-2 text-[2.5rem] leading-none font-medium tracking-[-0.035em] text-balance lg:text-[3.75rem]">
        {title}
      </h1>
      {summary && (
        <p className="mt-3.5 max-w-[60em] text-lg leading-snug text-pretty text-muted-foreground lg:text-[1.375rem]">
          {summary}
        </p>
      )}
    </header>
  );
}
