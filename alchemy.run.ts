import * as Alchemy from 'alchemy'
import * as Cloudflare from '@alchemy.run/cloudflare'
import { retain } from 'alchemy/RemovalPolicy'
import * as Config from 'effect/Config'
import * as Effect from 'effect/Effect'
import { prepareAlchemyMigrations } from './scripts/alchemy-migrations'

/**
 * Optional custom domain for the `prod` stage. The zone must already exist in
 * the Cloudflare account. When set, it becomes the production auth origin and
 * every hostname is trusted by Better Auth. Passkeys are bound to this domain,
 * so pick it before users register passkeys.
 *
 * @example { name: 'app.example.com', aliases: ['www.app.example.com'] }
 */
const productionDomain = undefined as Cloudflare.WorkerDomainConfig | undefined

const isProduction = Alchemy.Stage.pipe(Effect.map((stage) => stage === 'prod'))

export const Database = Cloudflare.D1.Database(
  'Database',
  Effect.gen(function* () {
    const production = yield* isProduction
    return {
      name: production ? 'safety_car_db' : undefined,
      migrations: prepareAlchemyMigrations(),
    }
  }),
  // Keep the database (and its users) if the stack is destroyed or renamed.
).pipe(retain(isProduction))

const websiteProps = Effect.gen(function* () {
  const production = yield* isProduction
  const domain = production ? productionDomain : undefined
  const domainOrigins = domain
    ? [domain.name, ...(domain.aliases ?? [])].map((host) => `https://${host}`)
    : []

  return {
    name: production ? 'safety-car' : undefined,
    assets: { runWorkerFirst: false },
    compatibility: {
      date: '2026-03-18',
      flags: ['nodejs_compat'],
    },
    domain,
    observability: {
      enabled: true,
      logs: { enabled: true, invocationLogs: true },
    },
    env: {
      DB: Database,
      BETTER_AUTH_URL: domainOrigins[0] ?? Config.String('BETTER_AUTH_URL'),
      BETTER_AUTH_TRUSTED_ORIGINS: domainOrigins.join(','),
      BETTER_AUTH_SECRET: Config.Redacted('BETTER_AUTH_SECRET'),
      ADMIN_OWNER_EMAIL: Config.Redacted('ADMIN_OWNER_EMAIL'),
    },
  }
})

export class Website extends Cloudflare.Website.Vite<Website>()(
  'Website',
  websiteProps,
) {}

export type WebsiteEnv = Cloudflare.InferEnv<typeof Website>

export default Alchemy.Stack(
  'safety-car',
  {
    providers: Cloudflare.providers(),
    state: Cloudflare.state(),
  },
  Effect.gen(function* () {
    const database = yield* Database
    const website = yield* Website

    return {
      databaseId: database.databaseId.as<string>(),
      url: website.url.as<string>(),
    }
  }),
)
