/** Where the reader's light or dark choice is kept in their browser (components/ThemeToggle.tsx). */
export const THEME_KEY = "asylon-theme";

/**
 * Runs before first paint so a remembered theme never flashes. Inline, so it is allowed by the
 * static pages' policy ('unsafe-inline' scripts from this origin) and given the nonce on portal pages.
 * A plain module, not the toggle's: a client module's exports reach the server as references, and a
 * reference joined to another string is written into the page as an error, not a script.
 */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;
