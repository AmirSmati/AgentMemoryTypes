import Link from "next/link";
import { PageHeader } from "@/components/page-header";

export default function NotFound() {
  return (
    <>
      <PageHeader title="Page not found" />
      <p className="band pb-16">
        No architecture has this address. Pick one from the sidebar, or{" "}
        <Link href="/" className="underline underline-offset-4">
          open the first page
        </Link>
        .
      </p>
    </>
  );
}
