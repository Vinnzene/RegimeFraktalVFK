/** Skrip inline untuk <head>. */
export const THEME_KEY = "theme";

/** Tema gelap adalah bawaan; tema terang hanya bila pengguna pernah memilihnya. */
export const THEME_INIT_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");document.documentElement.dataset.theme=t==="light"?"light":"dark";}catch(e){document.documentElement.dataset.theme="dark";}`;
