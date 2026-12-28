import { z } from "zod";

export const signInSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

export const resetPasswordRequestSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});

export const acceptInviteSchema = z
  .object({
    token: z.string().min(16, "Invitation token is invalid."),
    fullName: z.string().trim().min(2, "Enter your full name.").max(100),
    password: z
      .string()
      .min(12, "Password must be at least 12 characters long.")
      .max(128),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const mfaVerifySchema = z.object({
  factorId: z.string().uuid("Invalid authenticator factor."),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit code from your authenticator app."),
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
export type AcceptInviteInput = z.infer<typeof acceptInviteSchema>;
export type MfaVerifyInput = z.infer<typeof mfaVerifySchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
