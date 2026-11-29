import type { RouteLocationNormalizedLoaded, Router } from 'vue-router'

export const candidateDetailViewKey = (route: RouteLocationNormalizedLoaded, router: Router) =>
  router.resolve({
    path: route.path,
    query: { ...route.query, feedbackRound: undefined },
    hash: route.hash
  }).fullPath
