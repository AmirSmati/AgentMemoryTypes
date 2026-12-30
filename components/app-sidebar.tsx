"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { SidebarGroupData } from "@/content";
import { Sidebar, SidebarContent, useSidebar } from "./ui/sidebar";

const row = "flex min-h-8 items-center gap-2 max-md:min-h-11";

export function AppSidebar({ groups }: { groups: SidebarGroupData[] }) {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const close = () => setOpenMobile(false);

  return (
    <Sidebar>
      <SidebarContent className="gap-0 px-6 py-7">
        <Link
          href="/"
          onClick={close}
          className="self-start font-medium hover:text-primary"
        >
          LLM memory and RAG
        </Link>
        <p className="mono text-muted-foreground">Step by step</p>

        <nav aria-label="Architectures" className="mono mt-9 flex flex-col gap-5">
          {groups.map((group) => (
            <section key={group.title}>
              <h2 className="mb-1 text-foreground">{group.title}</h2>
              <ul className="border-l pl-2.5">
                {group.items.map(({ number, name, slug }) => {
                  const content = (
                    <>
                      <span aria-hidden className="w-4 shrink-0 text-right">
                        {number}
                      </span>
                      <span className="group-aria-[current]:underline group-aria-[current]:underline-offset-4">
                        {name}
                      </span>
                    </>
                  );
                  return (
                    <li key={name}>
                      {slug ? (
                        <Link
                          href={`/${slug}`}
                          onClick={close}
                          aria-current={pathname === `/${slug}` ? "page" : undefined}
                          className={`group ${row} transition-colors hover:text-primary aria-[current]:text-primary`}
                        >
                          {content}
                        </Link>
                      ) : (
                        <span className={`${row} text-muted-foreground`}>
                          {content}
                          <span className="sr-only">, not built yet</span>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </nav>
        <p
          aria-hidden
          className="mt-8 border-t pt-4 text-[0.8125rem] leading-normal text-muted-foreground"
        >
          Pages in grey aren’t built yet.
        </p>
      </SidebarContent>
    </Sidebar>
  );
}
