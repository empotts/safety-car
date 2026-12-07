import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { tanstackStartCookies } from 'better-auth/tanstack-start'
import { passkey } from '@better-auth/passkey'
import { db, schema } from '~/db'
import { env } from '~/env'

const secret = env.BETTER_AUTH_SECRET
const baseURL = env.BETTER_AUTH_URL
// Custom-domain hostnames from alchemy.run.ts; baseURL's origin is always trusted.
const trustedOrigins = env.BETTER_AUTH_TRUSTED_ORIGINS.split(',').filter(Boolean)

export const auth = betterAuth({
  secret,
  baseURL,
  trustedOrigins,
  database: drizzleAdapter(db, {
    provider: 'sqlite',
    schema,
  }),
  emailAndPassword: {
    enabled: true,
  },
  user: {
    additionalFields: {
      accessStatus: {
        type: 'string',
        required: false,
        defaultValue: 'pending',
        input: false,
      },
      approvedAt: {
        type: 'date',
        required: false,
        input: false,
      },
    },
  },
  plugins: [passkey(), tanstackStartCookies()],
})
