/** Same rules as the server (website + app + admin): phone, email and password format. */

export const VALIDATION_MESSAGES = {
  phone: 'Please enter a valid 10 digit mobile number.',
  email: 'Please enter a valid email address, like name@gmail.com.',
  password:
    'Password must be at least 8 characters and have 1 capital letter, 1 small letter, 1 number and 1 special character (like @ # $ !).',
};

export const PASSWORD_HINT = 'Min 8 characters with A-Z, a-z, 0-9 and a symbol (@ # $ !)';

/** Keep only digits and at most 10 of them (for phone inputs). */
export function phoneDigits(text: string): string {
  return text.replace(/\D/g, '').slice(0, 10);
}

export function isValidPhone10(phone: string): boolean {
  let digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits.length === 10;
}

const EMAIL_TYPOS = new Set([
  'gmail.co', 'gmail.con', 'gmail.cm', 'gmail.om', 'gmail.comm', 'gmail.in', 'gmial.com', 'gamil.com', 'gmai.com',
  'gmal.com', 'gmaill.com', 'gnail.com', 'gmail.coom', 'gmeil.com',
  'yahoo.co', 'yahoo.con', 'yaho.com', 'yahooo.com', 'yhoo.com', 'yahho.com',
  'outlook.co', 'outlook.con', 'outlok.com', 'outllok.com', 'otlook.com',
  'hotmail.co', 'hotmail.con', 'hotmial.com', 'hotmal.com', 'hotmai.com',
  'rediffmail.co', 'rediffmail.con', 'redifmail.com', 'icloud.co', 'icloud.con', 'iclod.com',
]);

export function isValidEmail(email: string): boolean {
  const value = String(email || '').trim();
  if (!value || value.length > 191) return false;
  if (!/^[A-Za-z0-9._%+-]+@([A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/.test(value)) return false;
  const domain = value.split('@')[1].toLowerCase();
  return !EMAIL_TYPOS.has(domain);
}

export function isStrongPassword(password: string): boolean {
  return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])(?!.*\s).{8,}$/.test(password || '');
}
