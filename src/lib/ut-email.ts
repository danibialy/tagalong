/** Only UT student emails may join Tagalong (also enforced by the database on sign-up). */
export function isUtEmail(email: string): boolean {
  const e = email.trim().toLowerCase();
  return /^[^\s@]+@(spartans\.)?ut\.edu$/.test(e);
}
