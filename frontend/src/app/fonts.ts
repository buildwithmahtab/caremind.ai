import { Lora, Plus_Jakarta_Sans, Roboto_Mono } from "next/font/google";
import localFont from "next/font/local";

export const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const lora = Lora({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-lora",
  display: "swap",
});

export const robotoMono = Roboto_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-roboto-mono",
  display: "swap",
});

export const interDisplay = localFont({
  src: [
    { path: "../../public/fonts/inter-display-400.woff2", weight: "400" },
    { path: "../../public/fonts/inter-display-500.woff2", weight: "500" },
    { path: "../../public/fonts/inter-display-600.woff2", weight: "600" },
    { path: "../../public/fonts/inter-display-700.woff2", weight: "700" },
  ],
  variable: "--font-inter-display",
  display: "swap",
});

export const instrumentSerif = localFont({
  src: "../../public/fonts/instrument-serif-italic.woff2",
  weight: "400",
  style: "italic",
  variable: "--font-instrument-serif",
  display: "swap",
});
