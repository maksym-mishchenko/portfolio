/**
 * Compare a caller-supplied value with a secret in time that does not depend on
 * how much of it matches.
 */
export function safeEqual(given: unknown, secret: string): boolean {
  if (typeof given !== "string" || !given || !secret) return false;
  let difference = given.length ^ secret.length;
  for (let index = 0; index < secret.length; index += 1) {
    difference |= given.charCodeAt(index) ^ secret.charCodeAt(index);
  }
  return difference === 0;
}
