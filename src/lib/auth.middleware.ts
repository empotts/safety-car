import { createMiddleware, createServerOnlyFn } from '@tanstack/react-start'
import { getRequestHeaders, setResponseStatus } from '@tanstack/react-start/server'
import { eq } from 'drizzle-orm'
import { db } from '~/db'
import { user } from '~/db/schema'
import { env } from '~/env'
import { auth } from '~/lib/auth'

export const isOwnerEmail = createServerOnlyFn(
  (email: string) => email.toLowerCase() === env.ADMIN_OWNER_EMAIL.toLowerCase(),
)

/** The Better Auth session plus the user's access status, or `null`. */
export const loadAccessSession = createServerOnlyFn(async () => {
  const session = await auth.api.getSession({ headers: getRequestHeaders() })
  if (!session) return null

  const record = await db.query.user.findFirst({
    where: eq(user.id, session.user.id),
  })
  if (!record) return null

  const isOwner = isOwnerEmail(record.email)

  return {
    ...session,
    access: {
      status: isOwner ? ('active' as const) : record.accessStatus,
      isOwner,
    },
  }
})

export type AccessSession = NonNullable<Awaited<ReturnType<typeof loadAccessSession>>>

/** Server-function middleware: requires a signed-in user with active access. */
export const requireActive = createMiddleware({ type: 'function' }).server(
  async ({ next }) => {
    const session = await loadAccessSession()
    if (!session) {
      setResponseStatus(401)
      throw new Error('Unauthorized')
    }
    if (session.access.status !== 'active') {
      setResponseStatus(403)
      throw new Error('Forbidden')
    }
    return next({ context: { session } })
  },
)

/** Server-function middleware: requires the configured owner. */
export const requireOwner = createMiddleware({ type: 'function' })
  .middleware([requireActive])
  .server(async ({ next, context }) => {
    if (!context.session.access.isOwner) {
      setResponseStatus(403)
      throw new Error('Forbidden')
    }
    return next()
  })
