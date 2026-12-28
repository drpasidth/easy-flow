// Sets the password of an owner superuser account, from the server command line.
// Usage (run on the server, with the API stopped or running):
//   node server/set-superuser-password.mjs <username> "<new-password>"
// Only accounts with role "superuser" can be changed. Other data is not touched.
import { loadCollection, saveCollection } from './db.js';

const [username, newPassword] = process.argv.slice(2);
const MIN_PASSWORD_LENGTH = 6;

if (!username || !newPassword) {
  console.error('Usage: node server/set-superuser-password.mjs <username> "<new-password>"');
  process.exit(1);
}
if (newPassword.length < MIN_PASSWORD_LENGTH) {
  console.error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  process.exit(1);
}

const owner = loadCollection('users');
const users = owner.exists ? owner.data : [];
const index = users.findIndex((u) => u.username === username);

if (index < 0) {
  console.error(`No user named "${username}" in the owner database.`);
  process.exit(1);
}
if (users[index].role !== 'superuser') {
  console.error(`User "${username}" is not a superuser (role: ${users[index].role}). Nothing changed.`);
  process.exit(1);
}

users[index] = { ...users[index], password: newPassword, active: true };
saveCollection('users', users);
console.log(`Password updated for superuser "${username}" and account set to active.`);
