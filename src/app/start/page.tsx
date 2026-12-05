import type { Metadata } from "next";
import StartScreen from "./start-screen";

/** Start screen for the installed app (served at /?app=1 and /start). Personal, so never indexed. */
export const metadata: Metadata = {
  title: { absolute: "ShareAnything" },
  robots: { index: false, follow: false },
};

export default function StartPage() {
  return <StartScreen />;
}
