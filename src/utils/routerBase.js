// 资源挂载型部署（如 Trae 会把构建基路径改为 /_assets/<版本号>/）只影响资源地址，
// 应用本身仍挂在站点根路径，此时不能把构建基路径直接当作路由 basename。
export function resolveBasename(baseUrl, pathname) {
  const base = (baseUrl || "/").replace(/\/+$/, "") || "/"
  if (base === "/") return "/"
  if (pathname === base || pathname.startsWith(base + "/")) return base
  return "/"
}
