import { z } from "zod";

export const UNDER_AGE_ERROR = "Yumeverse is for adults only (18+).";

export function calculateAge(
  birthdateStr: string,
  referenceDate: Date = new Date()
): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthdateStr);
  if (!match) return -1;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return -1;
  }

  const refYear = referenceDate.getUTCFullYear();
  const refMonth = referenceDate.getUTCMonth() + 1;
  const refDay = referenceDate.getUTCDate();

  let age = refYear - year;
  if (refMonth < month || (refMonth === month && refDay < day)) {
    age -= 1;
  }
  return age;
}

export function isAdult(
  birthdateStr: string,
  referenceDate: Date = new Date()
): boolean {
  const age = calculateAge(birthdateStr, referenceDate);
  return age >= 18 && age <= 120;
}

export function getPasswordStrength(password: string): {
  score: number;
  label: "Weak" | "Fair" | "Strong";
} {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Za-z]/.test(password) && /\d/.test(password)) score += 1;
  if (password.length >= 12 || /[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { score, label: "Weak" };
  if (score === 2) return { score, label: "Fair" };
  return { score, label: "Strong" };
}

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .regex(/[A-Za-z]/, "Password must include at least one letter.")
  .regex(/\d/, "Password must include at least one number.");

export const birthdateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Please enter a valid birthdate.")
  .refine((val) => calculateAge(val) >= 0, "Please enter a valid birthdate.")
  .refine((val) => isAdult(val), UNDER_AGE_ERROR);

export const signupSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: passwordSchema,
  displayName: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters.")
    .max(40, "Display name must be 40 characters or fewer."),
  birthdate: birthdateSchema,
});

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Please enter your password."),
});

export const onboardingSchema = z.object({
  birthdate: birthdateSchema,
  displayName: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters.")
    .max(40, "Display name must be 40 characters or fewer.")
    .optional()
    .or(z.literal("")),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type OnboardingInput = z.infer<typeof onboardingSchema>;

export function mapAuthError(rawMessage: string): string {
  const msg = rawMessage.toLowerCase();

  if (
    msg.includes("invalid login credentials") ||
    msg.includes("invalid credentials")
  ) {
    return "Incorrect email or password. Please try again.";
  }
  if (
    msg.includes("already registered") ||
    msg.includes("already exists") ||
    msg.includes("user already")
  ) {
    return "An account with this email already exists. Try logging in instead.";
  }
  if (msg.includes("email not confirmed")) {
    return "Please confirm your email address before logging in.";
  }
  if (msg.includes("rate limit") || msg.includes("too many requests")) {
    return "Too many attempts. Please wait a moment and try again.";
  }
  if (
    msg.includes("fetch failed") ||
    msg.includes("network") ||
    msg.includes("failed to fetch")
  ) {
    return "Network error. Please check your connection and try again.";
  }
  if (msg.includes("profiles_adult_birthdate_check")) {
    return UNDER_AGE_ERROR;
  }

  return "Something went wrong. Please try again.";
}
