/** Update historical branding when displaying stored CMS copy. */
export function brandCopy(value: string): string {
  return value.replace(/\b(?:AffordableHomes(?:\.co)?|ModularHome(?:\.com)?|TinyHomes\.co)\b/gi, "ModularCabins.com");
}
