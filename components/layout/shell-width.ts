export const SHELL_WIDTH_CLASS = {
  compact: "max-w-md",
  form: "max-w-xl",
  standard: "max-w-2xl",
  wide: "max-w-5xl",
} as const;

export type ShellWidth = keyof typeof SHELL_WIDTH_CLASS;

export function getShellWidthClass(width: ShellWidth): string {
  return SHELL_WIDTH_CLASS[width];
}
