import { redirect } from "next/navigation";
import { architectures } from "@/content";

export default function Home() {
  redirect(`/${architectures[0].slug}`);
}
