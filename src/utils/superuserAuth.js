// Superuser credentials, kept in memory only (cleared on reload). Set after the superuser
// confirms an email-setting change; sent as headers with Company Settings saves.
let creds = null;

export function setSuperuserCreds(value) {
  creds = value ? { username: String(value.username), password: String(value.password) } : null;
}

export function getSuperuserCreds() {
  return creds;
}
