const { z } = require('zod');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier.');

function normalizeEventsField(val) {
  if (Array.isArray(val)) return val;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        return [];
      }
    }
    return trimmed.split(',').map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

const registerSchema = z.object({
  name: z
    .string({ required_error: 'Enter your full name.' })
    .trim()
    .min(2, 'Enter your full name.')
    .max(80, 'Name is too long.')
    .regex(/^[\p{L}][\p{L}\p{M}\s.'-]*$/u, 'Use letters, spaces, dots and hyphens only.'),
  rollNumber: z
    .string({ required_error: 'Enter your roll number.' })
    .trim()
    .min(3, 'Roll number looks too short.')
    .max(30, 'Roll number is too long.')
    .regex(/^[A-Za-z0-9][A-Za-z0-9\-/_.]*$/, 'Use letters, numbers and - / _ . only.')
    .transform((s) => s.toUpperCase()),
  mobileNumber: z
    .string({ required_error: 'Enter your mobile number.' })
    .trim()
    .transform((s) => s.replace(/[\s()-]/g, ''))
    .refine((s) => /^(?:\+91)?[6-9]\d{9}$|^\+?\d{10,15}$/.test(s), 'Enter a valid 10-digit mobile number.'),
  college: z
    .string({ required_error: 'Enter your college name.' })
    .trim()
    .min(3, 'Enter your college name.')
    .max(120, 'College name is too long.'),
  department: z
    .string({ required_error: 'Enter your department.' })
    .trim()
    .min(2, 'Enter your department.')
    .max(100, 'Department name is too long.'),
  yearOfStudy: z
    .string({ required_error: 'Select your year of study.' })
    .trim()
    .min(1, 'Select your year of study.')
    .max(30, 'Year of study is too long.'),
  email: z
    .string({ required_error: 'Enter your email address.' })
    .trim()
    .toLowerCase()
    .max(120, 'Email is too long.')
    .email('Enter a valid email address, like name@college.edu.'),
  level: z.enum(['UG', 'PG'], { errorMap: () => ({ message: 'Choose UG or PG.' }) }),
  events: z.preprocess(
    normalizeEventsField,
    z
      .array(z.string().trim().min(1).max(100), { required_error: 'Select at least one event.' })
      .min(1, 'Select at least one event.')
      .max(12, 'Too many events selected.')
      .transform((arr) => [...new Set(arr)])
  ),
  transactionRef: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Za-z0-9]{6,30}$/, 'Enter the 6–30 character transaction or UTR number from your payment app.')
    .optional()
    .or(z.literal('').transform(() => undefined)),
  paymentAmount: z.preprocess(
    (v) => (v === '' || v === undefined || v === null ? undefined : Number(v)),
    z.number({ invalid_type_error: 'Invalid payment amount.' }).finite().positive().optional()
  ),
  merchantUpiId: z.string().trim().max(120).optional(),
  registrationRef: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^MM27-[A-Z0-9]{8}$/)
    .optional()
    .or(z.literal('').transform(() => undefined)),
  // Honeypot: real users never see or fill this field.
  website: z.string().max(0).optional(),
});

const initiateUpiPaymentSchema = z.object({
  level: z.enum(['UG', 'PG'], { errorMap: () => ({ message: 'Choose UG or PG.' }) }),
});

const paymentStatusLookupSchema = z.object({
  registrationId: z
    .string({ required_error: 'Enter your Registration ID.' })
    .trim()
    .toUpperCase()
    .regex(/^MM27-[A-Z0-9]{8}$/, 'Enter a valid Registration ID (e.g. MM27-7K3Q9XZA).'),
  email: z
    .string({ required_error: 'Enter your registered email address.' })
    .trim()
    .toLowerCase()
    .email('Enter a valid email address.'),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.').max(200),
  rememberMe: z.boolean().optional().default(false),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
});

const resetPasswordSchema = z.object({
  token: z.string().trim().min(20, 'Invalid or missing reset token.').max(200),
  newPassword: z
    .string()
    .min(10, 'Use at least 10 characters.')
    .max(200)
    .regex(/[a-z]/, 'Include a lowercase letter.')
    .regex(/[A-Z]/, 'Include an uppercase letter.')
    .regex(/\d/, 'Include a number.'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z
    .string()
    .min(10, 'Use at least 10 characters.')
    .max(200)
    .regex(/[a-z]/, 'Include a lowercase letter.')
    .regex(/[A-Z]/, 'Include an uppercase letter.')
    .regex(/\d/, 'Include a number.'),
});

const statusSchema = z.object({
  status: z.enum(['registered', 'attended', 'completed', 'not_completed']),
});

const bulkStatusSchema = statusSchema.extend({
  ids: z.array(objectId).min(1).max(200),
});

const paymentUpdateSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED', 'MANUAL REVIEW', 'verified', 'rejected']),
  note: z.string().trim().max(500).optional(),
});

const paymentRejectSchema = z.object({
  reason: z
    .string({ required_error: 'Enter a rejection reason.' })
    .trim()
    .min(3, 'Enter a rejection reason (at least 3 characters).')
    .max(500, 'Rejection reason is too long.'),
});

const paymentManualReviewSchema = z.object({
  note: z.string().trim().max(500).optional(),
});

const eventSchema = z.object({
  name: z.string().trim().min(2, 'Enter an event name.').max(100),
  category: z.enum(['UG', 'PG', 'Common']),
  description: z.string().trim().max(2000).default(''),
  rules: z.array(z.string().trim().min(1).max(400)).max(30).default([]),
  coordinators: z
    .array(
      z.object({
        name: z.string().trim().min(2).max(80),
        role: z.string().trim().max(80).optional().default(''),
        phone: z.string().trim().max(20).optional().default(''),
      })
    )
    .max(10)
    .default([]),
  isActive: z.boolean().default(true),
  order: z.number().int().min(0).max(1000).default(0),
});

const listQuerySchema = z.object({
  search: z.string().trim().max(80).optional(),
  college: z.string().trim().max(120).optional(),
  level: z.enum(['UG', 'PG']).optional(),
  event: objectId.optional(),
  status: z.enum(['registered', 'attended', 'completed', 'not_completed']).optional(),
  payment: z.enum(['APPROVED', 'REJECTED', 'MANUAL REVIEW', 'pending', 'verified', 'rejected']).optional(),
  certificate: z.enum(['none', 'pending', 'sent', 'failed']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(25),
});

const paymentListQuerySchema = z.object({
  search: z.string().trim().max(80).optional(),
  category: z.enum(['UG', 'PG']).optional(),
  status: z.enum(['APPROVED', 'REJECTED', 'MANUAL REVIEW']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

const certificateFieldConfigSchema = z.object({
  xPct: z.coerce.number().min(0).max(98),
  yPct: z.coerce.number().min(2).max(98),
  maxWidthPct: z.coerce.number().min(5).max(98),
  fontSize: z.coerce.number().min(8).max(72),
  minFontSize: z.coerce.number().min(6).max(36).default(9),
  fontFamily: z.enum(['timesBold', 'times', 'helveticaBold', 'helvetica', 'courierBold']).default('timesBold'),
  align: z.enum(['left', 'center', 'right']).default('center'),
  color: z.string().trim().regex(/^#[0-9a-f]{6}$/i, 'Use a valid hex color (#RRGGBB).').default('#111827'),
  uppercase: z.boolean().default(false),
});

const certificateTemplateFieldsSchema = z.object({
  studentName: certificateFieldConfigSchema,
  college: certificateFieldConfigSchema,
  eventName: certificateFieldConfigSchema,
});

const certificateDistributeSchema = z.object({
  level: z.enum(['', 'UG', 'PG']).optional().default(''),
  eventId: z.string().trim().max(40).optional().default(''),
  search: z.string().trim().max(80).optional().default(''),
  eligibilityMode: z.enum(['approved_eligible', 'completed_only']).optional().default('approved_eligible'),
  batchSize: z.coerce.number().int().min(1).max(100).optional(),
  batchDelayMs: z.coerce.number().int().min(0).max(300000).optional(),
  itemDelayMs: z.coerce.number().int().min(0).max(30000).optional(),
  dailyLimit: z.coerce.number().int().min(1).max(50000).optional(),
  hourlyLimit: z.coerce.number().int().min(1).max(10000).optional(),
});

const certificateTestEmailSchema = z.object({
  toEmail: z.string().trim().toLowerCase().email('Enter a valid test email address.'),
  registrationId: objectId.optional(),
});

module.exports = {
  objectId,
  registerSchema,
  initiateUpiPaymentSchema,
  paymentStatusLookupSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  statusSchema,
  bulkStatusSchema,
  paymentUpdateSchema,
  paymentRejectSchema,
  paymentManualReviewSchema,
  eventSchema,
  listQuerySchema,
  paymentListQuerySchema,
  certificateFieldConfigSchema,
  certificateTemplateFieldsSchema,
  certificateDistributeSchema,
  certificateTestEmailSchema,
};
