import { z } from "zod";

export const signInSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
  next: z.string().optional(),
});

export const resetPasswordRequestSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});

const password = z
  .string()
  .min(12, "Use at least 12 characters for the password.")
  // Longer passwords are cut off by the sign-in service, so they are refused instead.
  .max(72, "Use at most 72 characters for the password.");
const same = (data: { password: string; confirmPassword: string }) => data.password === data.confirmPassword;
const notSame = { message: "The two passwords are not the same.", path: ["confirmPassword"] };

const token = z.string().regex(/^[A-Za-z0-9_-]{43}$/, "This invitation link is not complete. Open it again from your message.");
export const joinSchema = z
  .object({
    token,
    fullName: z.string().trim().min(3, "Enter your full name.").max(80, "Full name can have at most 80 characters."),
    password,
    confirmPassword: z.string(),
  })
  .refine(same, notSame);
export const addRoleSchema = z.object({ token });
export const newPasswordSchema = z.object({ password, confirmPassword: z.string() }).refine(same, notSame);

export const mfaVerifySchema = z.object({
  factorId: z.string().uuid("Invalid authenticator factor."),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit code from your authenticator app."),
  next: z.string().optional(),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters.").max(100),
  phone: z
    .string()
    .trim()
    .max(20, "Phone number is too long.")
    .optional()
    .or(z.literal("")),
  digestEnabled: z.boolean(),
});

export type SignInInput = z.infer<typeof signInSchema>;
export type ResetPasswordRequestInput = z.infer<typeof resetPasswordRequestSchema>;
export type MfaVerifyInput = z.infer<typeof mfaVerifySchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
