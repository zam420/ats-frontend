export const relativeColumnWidths = (widths: string[]): string[] | undefined => {
  if (!widths.length) return
  const parsed = widths.map(width => /^(\d+(?:\.\d+)?)(pt|px|in|cm|mm|pc)$/.exec(width))
  if (parsed.some(item => !item) || parsed.some(item => item?.[2] !== parsed[0]?.[2])) return
  const values = parsed.map(item => Number(item?.[1]))
  const total = values.reduce((sum, width) => sum + width, 0)
  if (!Number.isFinite(total) || total <= 0) return
  return values.map(width => `${width / total * 100}%`)
}
