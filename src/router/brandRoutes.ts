import type { RouteLocationNormalized, RouteLocationRaw, RouteRecordRaw, Router } from 'vue-router'

export const withOptionalBrand = (route: RouteRecordRaw): RouteRecordRaw => {
  const branded = { ...route }
  if (route.path.startsWith('/') && !route.path.startsWith('/:boardPath'))
    branded.path = `/:boardPath?${route.path}`
  if (route.children) branded.children = route.children.map(withOptionalBrand)
  return branded
}

export const withBrandPath = (path: string, boardPath: unknown) =>
  typeof boardPath === 'string' && boardPath ? `/${encodeURIComponent(boardPath)}${path}` : path

export const unbrandPath = (path: string, boardPath: unknown) => {
  const prefix = withBrandPath('', boardPath)
  return prefix && (path === prefix || path.startsWith(`${prefix}/`)) ? path.slice(prefix.length) || '/' : path
}

export const brandRedirect = (router: Router, to: RouteLocationNormalized, from: RouteLocationNormalized) => {
  const boardPath = from.params.boardPath
  if (typeof boardPath !== 'string' || !boardPath || to.params.boardPath) return
  const path = withBrandPath(to.path, boardPath)
  if (router.resolve(path).params.boardPath === boardPath) return { path, query: to.query, hash: to.hash }
}

export const brandHref = (router: Router, location: RouteLocationRaw) => {
  const target = router.resolve(location)
  const boardPath = router.currentRoute.value.params.boardPath
  if (!boardPath || target.params.boardPath) return target.href
  const branded = router.resolve(withBrandPath(target.fullPath, boardPath))
  return branded.params.boardPath === boardPath ? branded.href : target.href
}
