// Cheap checks that run before the converters, whose cost grows much faster than their input.
import { HttpError } from "../http";

export const MAX_LINES = 20_000;
export const MAX_HTML_TAGS = 30_000;

export const tooComplex = () => new HttpError(413, "too_large", "This file is too large to import");

export function assertFewLines(text: string): string {
  let lines = 1;
  for (const _ of text.matchAll(/\r\n?|\n/g)) if (++lines > MAX_LINES) throw tooComplex();
  return text;
}

export function assertFewTags(html: string): string {
  let tags = 0;
  for (const _ of html.matchAll(/</g)) if (++tags > MAX_HTML_TAGS) throw tooComplex();
  return html;
}
