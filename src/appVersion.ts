/** The app version from package.json (set by Vite at build time), shown in the sidebar and exports. */
declare const __APP_VERSION__: string;

export const APP_VERSION: string = __APP_VERSION__;
export const APP_NAME_VERSION = `CAST Studio ${APP_VERSION}`;
