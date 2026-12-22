import { z } from "zod";
import {
  categoriesFor,
  EXPENSE_CATEGORIES,
  TRANSACTION_TYPES,
} from "./categories";
import { MAX_AMOUNT_CENTS } from "./money";
import { PASSWORD_MIN_LENGTH } from "./password";

/** The API contract. The server validates with these; the web app imports only the types. */

/** bcrypt ignores everything past 72 bytes, so longer passwords are refused rather than cut. */
const PASSWORD_MAX_BYTES = 72;

const email = z
  .string("Enter your email address.")
  .trim()
  .max(254, "That email address is too long.")
  .pipe(z.email("Enter an email address like name@example.com."));

const newPassword = z
  .string("Enter a password.")
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`)
  .refine(
    (value) => new TextEncoder().encode(value).length <= PASSWORD_MAX_BYTES,
    {
      message: `Use at most ${PASSWORD_MAX_BYTES} characters.`,
    },
  );

/** Existing passwords are only compared, so older, shorter ones must stay valid here. */
const existingPassword = z
  .string("Enter your password.")
  .min(1, "Enter your password.")
  .max(1024, "That password is too long.");

export const registerSchema = z.object({
  email: email.transform((value) => value.toLowerCase()),
  password: newPassword,
});

export const loginSchema = z.object({
  email: z
    .string("Enter your email address.")
    .trim()
    .min(1, "Enter your email address.")
    .max(254),
  password: existingPassword,
});

export const changePasswordSchema = z.object({
  currentPassword: existingPassword,
  newPassword,
});

export const deleteAccountSchema = z.object({ password: existingPassword });

const amountCents = z
  .int("Enter an amount.")
  .positive("Enter an amount above zero.")
  .max(MAX_AMOUNT_CENTS, "That amount is too large.");

export const daySchema = z.iso
  .date("Choose a valid date.")
  .refine((day) => day >= "1970-01-01" && day <= "2099-12-31", {
    message: "Choose a date between 1970 and 2099.",
  });

export const monthSchema = z
  .string()
  .regex(/^(19[7-9]\d|20\d\d)-(0[1-9]|1[0-2])$/, "Use a month like 2026-03.");

export const transactionInputSchema = z
  .object({
    description: z
      .string("Enter a description.")
      .trim()
      .min(1, "Enter a description.")
      .max(200, "Use at most 200 characters."),
    amountCents,
    type: z.enum(TRANSACTION_TYPES, "Choose income or expense."),
    category: z.string("Choose a category."),
    date: daySchema,
  })
  .refine((input) => categoriesFor(input.type).includes(input.category), {
    path: ["category"],
    message: "Choose a category from the list.",
  });

export const transactionFilterSchema = z.object({
  month: monthSchema.optional(),
  type: z.enum(TRANSACTION_TYPES).optional(),
  category: z.string().min(1).max(100).optional(),
  q: z.string().trim().max(200).optional(),
});

export const transactionListSchema = transactionFilterSchema.extend({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const monthQuerySchema = z.object({ month: monthSchema });

export const budgetKeySchema = z.object({
  month: monthSchema,
  category: z.enum(EXPENSE_CATEGORIES, "Choose a spending category."),
});
export const budgetInputSchema = z.object({ limitCents: amountCents });

export const goalInputSchema = z.object({
  name: z
    .string("Enter a goal name.")
    .trim()
    .min(1, "Enter a goal name.")
    .max(80, "Use at most 80 characters."),
  targetCents: amountCents,
});
export const amountSchema = z.object({ amountCents });

export type GoalInput = z.infer<typeof goalInputSchema>;
export type TransactionInput = z.infer<typeof transactionInputSchema>;
export type TransactionFilter = z.infer<typeof transactionFilterSchema>;
export type TransactionListQuery = z.infer<typeof transactionListSchema>;
