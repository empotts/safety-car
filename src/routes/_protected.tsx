import { Outlet, createFileRoute, redirect } from '@tanstack/react-router'
import { getApprovedSession } from '~/lib/auth.functions'

export const Route = createFileRoute('/_protected')({
  beforeLoad: async ({ location }) => {
    const session = await getApprovedSession()

    if (!session) {
      throw redirect({ to: '/login', search: { redirect: location.href } })
    }

    return { session }
  },
  component: () => <Outlet />,
})
