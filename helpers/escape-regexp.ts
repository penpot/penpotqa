/**
 * Escapes the characters a RegExp treats as special, so a name such as
 * 'Team (old)' or 'v1.0' is matched literally.
 * @param value Text to escape, e.g. 'Team (old)'.
 * @returns The escaped text, e.g. 'Team \\(old\\)'.
 */
export const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
