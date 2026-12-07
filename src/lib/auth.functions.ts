import { createServerFn } from '@tanstack/react-start'
import { asc, eq } from 'drizzle-orm'
import { db } from '~/db'
import { session as sessionTable, user } from '~/db/schema'
import { isOwnerEmail, loadAccessSession, requireOwner } from '~/lib/auth.middleware'

export const getSession = createServerFn({ method: 'GET' }).handler(() =>
  loadAccessSession(),
)

export const getApprovedSession = createServerFn({ method: 'GET' }).handler(async () => {
  const session = await loadAccessSession()
  if (!session || session.access.status !== 'active') return null
  return session
})

export const listUsers = createServerFn({ method: 'GET' })
  .middleware([requireOwner])
  .handler(async () => {
    const users = await db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        accessStatus: user.accessStatus,
        approvedAt: user.approvedAt,
        createdAt: user.createdAt,
      })
      .from(user)
      .orderBy(asc(user.createdAt))

    return users.map((item) => ({ ...item, isOwner: isOwnerEmail(item.email) }))
  })

export const setUserAccess = createServerFn({ method: 'POST' })
  .middleware([requireOwner])
  .validator((input: { userId: string; status: 'active' | 'revoked' }) => {
    if (typeof input?.userId !== 'string' || !input.userId) {
      throw new Error('userId is required')
    }
    if (input.status !== 'active' && input.status !== 'revoked') {
      throw new Error('status must be active or revoked')
    }
    return { userId: input.userId, status: input.status }
  })
  .handler(async ({ data }) => {
    const target = await db.query.user.findFirst({
      where: eq(user.id, data.userId),
    })
    if (!target) throw new Error('User not found')
    if (isOwnerEmail(target.email)) throw new Error('The owner cannot be revoked')

    await db
      .update(user)
      .set({
        accessStatus: data.status,
        approvedAt: data.status === 'active' ? new Date() : null,
      })
      .where(eq(user.id, data.userId))

    if (data.status === 'revoked') {
      await db.delete(sessionTable).where(eq(sessionTable.userId, data.userId))
    }

    return { ok: true }
  })
