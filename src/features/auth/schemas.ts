import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export const signupSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long'),
});

export const profileSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, 'Full name is required')
    .max(100, 'Name must be under 100 characters'),
  university_id: z.string().uuid('Select a university'),
  institute_id: z.string().uuid('Select an institute'),
  programme_id: z.string().uuid('Select a programme'),
  scheme_id: z.string().uuid('Select a scheme'),
  current_semester: z.coerce
    .number()
    .int()
    .min(1, 'Semester must be at least 1')
    .max(16, 'Semester must be 16 or less'),
  admission_year: z.coerce
    .number()
    .int()
    .min(2000, 'Enter a valid admission year')
    .max(2100, 'Enter a valid admission year'),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
