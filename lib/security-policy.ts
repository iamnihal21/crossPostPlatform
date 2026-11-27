export function canWriteWorkspace(role: string | undefined) {
  return role === "owner" || role === "admin" || role === "member";
}

export function canManageSocialConnections(role: string | undefined) {
  return role === "owner" || role === "admin";
}

export function publishingEnabled() {
  return process.env.PUBLISHING_ENABLED === undefined || process.env.PUBLISHING_ENABLED === "true";
}

export function safeReturnPath(value: string | null, origin: string) {
  if (!value?.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(value)) return "/accounts";
  const destination = new URL(value, origin);
  return destination.origin === origin && !destination.pathname.startsWith("//")
    ? `${destination.pathname}${destination.search}${destination.hash}`
    : "/accounts";
}
