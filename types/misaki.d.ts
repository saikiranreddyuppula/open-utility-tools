declare module 'misaki-js' {
  export function fromUrl(
    base: string,
    options: { fetch: (url: URL) => Promise<Response> },
  ): (accent: 'us' | 'gb') => Promise<(text: string) => string>;
}
