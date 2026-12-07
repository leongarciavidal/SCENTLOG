/**
 * Colour theme. Dark is SCENTLOG's default; light is opt-in. The choice is
 * stored in the browser (localStorage) and applied as `data-theme` on <html>.
 * No account or database involved: it works for visitors too.
 */
export const THEME_STORAGE_KEY = "scentlog-theme";
export type Theme = "dark" | "light";

/**
 * Runs in <head> before the first paint, so a saved light theme never flashes
 * dark (and vice versa). Without a saved choice nothing is set: dark.
 */
export const THEME_SCRIPT = `(function(){try{if(localStorage.getItem("${THEME_STORAGE_KEY}")==="light")document.documentElement.setAttribute("data-theme","light")}catch(e){}})()`;
