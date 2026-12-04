import type { Metadata } from "next";
import "./globals.css";
import { cn } from "@/lib/utils";
import { instrumentSerif, interDisplay, lora, plusJakartaSans, robotoMono } from "./fonts";
import { TooltipProvider } from "@/components/ui/tooltip";

export const metadata: Metadata = {
  title: "CareMind AI | Personalized Care Intelligence Workspace",
  description:
    "Personalized, safety-aware healthcare care-tip intelligence, semantic retrieval, and patient follow-up workspace.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={cn(
        "dark h-full antialiased font-sans",
        plusJakartaSans.variable,
        lora.variable,
        robotoMono.variable,
        interDisplay.variable,
        instrumentSerif.variable
      )}
    >
      <body
        suppressHydrationWarning
        className={cn(
          "min-h-full flex flex-col [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          plusJakartaSans.className
        )}
      >
        <TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  );
}
