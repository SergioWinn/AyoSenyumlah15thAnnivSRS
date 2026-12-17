import "@fontsource-variable/bricolage-grotesque";
import "../tokens.css";
import "./globals.css";
import { ANNIVERSARY_TITLE } from "../lib/anniversary";

export const metadata = {
  title: ANNIVERSARY_TITLE + " · Sumber Rezeki",
  description: "Isi absen CAT konser dan lihat jadwal Personal Meet & Greet serta 2-Shot.",
};

const themeScript = `(function(){try{var saved=localStorage.getItem("theme");var theme=saved||(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");document.documentElement.dataset.theme=theme;}catch(e){}})()`;

export default function RootLayout({ children }) {
  return <html lang="id" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head><body>{children}</body></html>;
}
