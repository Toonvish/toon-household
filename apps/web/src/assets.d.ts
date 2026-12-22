/** Files the bundler turns into something else (apps/web/build.ts); a declaration for the tests' project too. */
declare module "*.css";

declare module "*.wasm" {
  /** The URL of the emitted file (imported `with { type: "file" }`). */
  const url: string;
  export default url;
}
