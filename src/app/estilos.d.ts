declare module '*.css';
declare module '@fontsource/*';
declare module '*&url' { const url: string; export default url }
interface ImportMeta { readonly env: { readonly VITE_SERVIDOR?: string } }
