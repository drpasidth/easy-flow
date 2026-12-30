// contact_ID is the unique index key of a contact (customer or vendor).
// Comparison ignores surrounding spaces and letter case. An empty contact_ID is allowed
// and is never treated as a duplicate.

export const contactKey = (v) => String(v ?? '').trim().toLowerCase();

// Returns the contact (other than `excludeId`) that already uses this contact_ID, or null.
export function findContactByKey(list, contactId, excludeId = null) {
  const key = contactKey(contactId);
  if (!key) return null;
  return list.find((c) => c.id !== excludeId && contactKey(c.customerId) === key) || null;
}
