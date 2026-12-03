import type { RouteLocationNormalized } from 'vue-router'

type AuthPage = 'login' | 'register' | 'forgot-password' | 'activate' | 'accept-invitation'

export const authPath = (boardPath: unknown, page: AuthPage) =>
  typeof boardPath === 'string' && boardPath ? `/${encodeURIComponent(boardPath)}/${page}` : `/${page}`

export const authLocation = (route: Pick<RouteLocationNormalized, 'meta' | 'params' | 'query'>, page: AuthPage) => ({
  path: authPath(route.meta.tenantAuth ? route.params.boardPath : undefined, page),
  query: typeof route.query.redirect === 'string' ? { redirect: route.query.redirect } : undefined
})
