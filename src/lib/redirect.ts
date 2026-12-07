export const DEFAULT_SIGNED_IN_PATH = '/protected'

/**
 * Only allow same-origin paths as post-login targets, so `?redirect=` can't
 * send users to another site (`//evil.com`, `/\evil.com`, `https://…`).
 */
export function sanitizeRedirectTarget(target?: unknown) {
  if (
    typeof target !== 'string' ||
    !target.startsWith('/') ||
    target.startsWith('//') ||
    target.startsWith('/\\')
  ) {
    return DEFAULT_SIGNED_IN_PATH
  }
  return target
}
