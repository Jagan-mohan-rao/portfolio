export const CODE_ADMIN_EMAILS = [
  "jaganrao.1008@gmail.com"
];

export function adminEmails() {
  const envAdminEmails = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

  return [...new Set([...CODE_ADMIN_EMAILS, ...envAdminEmails.map((email) => email.toLowerCase())])];
}
