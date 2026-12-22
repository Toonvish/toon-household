/**
 * What the bundler gives the browser code (apps/web/build.ts, apps/web/dev.ts).
 *
 * `process.env` does not exist in a browser: the bundler replaces exactly these two reads with their values, so exactly
 * these two are typed. Any other `process.env.X` is a type error here instead of a `ReferenceError` there.
 */
declare const process: {
  readonly env: {
    readonly NODE_ENV: "development" | "production" | "test";
    /** Base URL of the API, e.g. "http://localhost:3001". No trailing slash. */
    readonly PUBLIC_API_URL?: string;
  };
};
