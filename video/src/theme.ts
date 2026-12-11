import { loadFont } from "@remotion/google-fonts/Inter";

const inter = loadFont("normal", { weights: ["400", "500", "600", "700", "800"], subsets: ["latin"] });

export const FONT = inter.fontFamily;

export const C = {
  bg: "#0b1324",
  bg2: "#13213d",
  panel: "rgba(255,255,255,0.05)",
  panelBorder: "rgba(255,255,255,0.10)",
  text: "#eef2f8",
  muted: "#93a3bf",
  faint: "#55657f",
  cases: "#ff6b6b", // dengue cases
  rain: "#4dabf7", // rainfall / wet
  humid: "#63e6be", // humidity
  temp: "#ffa94d", // temperature
  veg: "#a9e34b", // vegetation
  accent: "#ffd43b", // highlights
  good: "#51cf66",
  bad: "#ff8787",
  purple: "#b197fc",
};

export const MUSIC_FILE = "music/bed.wav";
export const W = 1920;
export const H = 1080;
