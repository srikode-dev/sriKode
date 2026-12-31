// Checks for the public forms (comments, contact). Returns a friendly message, or null when all is fine.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const LIMITS = { name: 100, email: 254, subject: 200, text: 5000 };

export function checkForm(fields) {
  for (const [key, value] of Object.entries(fields)) {
    if (typeof value !== "string" || !value.trim()) return "Please fill in every field.";
    const max = key === "message" || key === "text" ? LIMITS.text : LIMITS[key];
    if (max && value.length > max) return `The ${key === "text" ? "comment" : key} is too long (up to ${max} characters).`;
  }
  if (fields.email !== undefined && !EMAIL.test(fields.email.trim())) return "Please enter a valid email address.";
  return null;
}
