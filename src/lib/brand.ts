/** Update historical branding when displaying stored CMS copy. */
export function brandCopy(value: string): string {
  return value.replace(/\b(?:ModularHome(?:\.com)?|AffordableHomes\.co)\b/gi, "TinyHomes.co");
}
