import type { RouteLocationNormalized } from 'vue-router'

type AuthPage = 'login' | 'register' | 'forgot-password' | 'activate' | 'accept-invitation'

export const authBoardPath = (route: Pick<RouteLocationNormalized, 'meta' | 'params'>) => {
  const path = route.meta.tenantAuth ? route.params.boardPath : undefined
  return typeof path === 'string' && path ? path : undefined
}

export const authPath = (boardPath: unknown, page: AuthPage) =>
  typeof boardPath === 'string' && boardPath ? `/${encodeURIComponent(boardPath)}/${page}` : `/${page}`

export const logoutLoginPath = (route: Pick<RouteLocationNormalized, 'params'>, fallback = '/login') => {
  const boardPath = route.params.boardPath
  return typeof boardPath === 'string' && boardPath ? authPath(boardPath, 'login') : fallback
}

export const authLocation = (route: Pick<RouteLocationNormalized, 'meta' | 'params' | 'query'>, page: AuthPage) => ({
  path: authPath(authBoardPath(route), page),
  query: typeof route.query.redirect === 'string' ? { redirect: route.query.redirect } : undefined
})

export const authLandingPath = (route: Pick<RouteLocationNormalized, 'meta' | 'params'>) => {
  const boardPath = authBoardPath(route)
  return typeof boardPath === 'string' && boardPath ? `/${encodeURIComponent(boardPath)}/jobs` : '/'
}

export const brandJobPath = (boardPath: string | null) =>
  boardPath ? `/${encodeURIComponent(boardPath)}/job` : '/'

export const resolveBrandLandingPath = (
  route: Pick<RouteLocationNormalized, 'meta' | 'params'>,
  candidate: boolean,
  canAccessJob: boolean,
  brandPath: string | null,
  canAccessDashboard = false,
  defaultPath = '/'
) => {
  if (canAccessDashboard) {
    return brandPath && (route.meta.tenantAuth || !candidate) ? `/${encodeURIComponent(brandPath)}/dashboard` : '/dashboard'
  }
  if (!route.meta.tenantAuth)
    return !candidate && brandPath && defaultPath !== '/' ? `/${encodeURIComponent(brandPath)}${defaultPath}` : '/'
  if (candidate) return authLandingPath(route)
  if (!canAccessJob) return '/'
  return brandJobPath(brandPath)
}

export const loginDestination = (route: Pick<RouteLocationNormalized, 'meta' | 'params' | 'query'>, activationRequired: boolean, landingPath = authLandingPath(route)) => {
  if (activationRequired) return authLocation(route, 'activate')
  return typeof route.query.redirect === 'string' && route.query.redirect
    ? route.query.redirect
    : landingPath
}
