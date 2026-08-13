/** Session + role helpers. Backed entirely by the MongoDB/Express API. */
export { useIdentity, useLogoutAction, login, signup, logout } from "@/lib/api";
export type { Role, Identity, SessionUser } from "@/lib/api";
