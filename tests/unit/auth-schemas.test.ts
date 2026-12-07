import { describe, expect, it } from "vitest";
import {
  UNDER_AGE_ERROR,
  birthdateSchema,
  calculateAge,
  getPasswordStrength,
  isAdult,
  mapAuthError,
  passwordSchema,
  signupSchema,
} from "@/lib/validators/auth";

describe("age verification helpers and schemas", () => {
  it("calculates age accurately around birthday boundaries", () => {
    const ref = new Date("2026-06-15T00:00:00Z");
    expect(calculateAge("2008-06-15", ref)).toBe(18);
    expect(calculateAge("2008-06-16", ref)).toBe(17);
    expect(calculateAge("2000-01-01", ref)).toBe(26);
    expect(isAdult("2008-06-15", ref)).toBe(true);
    expect(isAdult("2008-06-16", ref)).toBe(false);
  });

  it("rejects under-18 birthdates with the exact required message", () => {
    const recentYear = new Date().getUTCFullYear() - 15;
    const result = birthdateSchema.safeParse(`${recentYear}-01-01`);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(UNDER_AGE_ERROR);
    }
  });

  it("rejects invalid calendar dates", () => {
    expect(birthdateSchema.safeParse("1999-02-30").success).toBe(false);
    expect(birthdateSchema.safeParse("not-a-date").success).toBe(false);
  });

  it("accepts valid 18+ birthdates", () => {
    expect(birthdateSchema.safeParse("1995-04-20").success).toBe(true);
  });
});

describe("password validation and strength", () => {
  it("enforces min 8 chars, at least one letter, and at least one number", () => {
    expect(passwordSchema.safeParse("short1").success).toBe(false);
    expect(passwordSchema.safeParse("onlyletters").success).toBe(false);
    expect(passwordSchema.safeParse("12345678").success).toBe(false);
    expect(passwordSchema.safeParse("ValidPass1").success).toBe(true);
  });

  it("computes password strength labels", () => {
    expect(getPasswordStrength("abc").label).toBe("Weak");
    expect(getPasswordStrength("password1").label).toBe("Fair");
    expect(getPasswordStrength("StrongPass123!").label).toBe("Strong");
  });
});

describe("signupSchema & mapAuthError", () => {
  it("validates a complete adult signup payload", () => {
    const res = signupSchema.safeParse({
      email: "alex@example.com",
      password: "Password123",
      displayName: "Alex",
      birthdate: "1996-05-12",
    });
    expect(res.success).toBe(true);
  });

  it("maps raw Supabase errors to user-friendly messages", () => {
    expect(mapAuthError("Invalid login credentials")).toContain(
      "Incorrect email or password"
    );
    expect(mapAuthError("User already registered")).toContain(
      "already exists"
    );
    expect(mapAuthError("Failed to fetch")).toContain("Network error");
  });
});
