import type { Metadata, Viewport } from "next";
import { Host_Grotesk, Martian_Mono } from "next/font/google";
import type { CSSProperties } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { sidebarGroups } from "@/content";
import "./globals.css";

const sans = Host_Grotesk({ variable: "--font-host-grotesk", subsets: ["latin"] });
const mono = Martian_Mono({
  variable: "--font-martian-mono",
  subsets: ["latin"],
  axes: ["wdth"],
});

export const metadata: Metadata = {
  title: "LLM memory and RAG, step by step",
  description: "Step through how LLM memory strategies and RAG architectures work.",
};

export const viewport: Viewport = { themeColor: "#f0f2f1" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} antialiased`}>
      <body className="text-[1.0625rem] leading-[1.6]">
        <TooltipProvider>
          <SidebarProvider style={{ "--sidebar-width": "15.5rem" } as CSSProperties}>
            <AppSidebar groups={sidebarGroups} />
            <SidebarInset className="min-w-0">{children}</SidebarInset>
          </SidebarProvider>
        </TooltipProvider>
      </body>
    </html>
  );
}
