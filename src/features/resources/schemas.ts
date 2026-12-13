import { z } from 'zod';
import { MAX_PDF_BYTES } from '@/lib/security/pdf';
import { extractGoogleDriveFileId } from './google-drive';
import { extractYouTubeVideoId } from './youtube';

export const presignUploadSchema = z.object({
  subject_offering_id: z.string().uuid('Select a subject'),
  resource_type: z.enum(['pyq', 'note']),
  file_name: z.string().trim().min(1).max(200).optional(),
  content_type: z.literal('application/pdf', {
    errorMap: () => ({ message: 'Only PDF files are allowed' }),
  }),
  file_size_bytes: z
    .number()
    .int()
    .positive('File cannot be empty')
    .max(
      MAX_PDF_BYTES,
      `PDF must be ${Math.round(MAX_PDF_BYTES / (1024 * 1024))} MB or smaller`
    ),
});

export const createResourceSchema = z
  .object({
    subject_offering_id: z.string().uuid('Select a subject'),
    institute_id: z.string().uuid().optional().nullable(),
    resource_type: z.enum(['pyq', 'note', 'video_link']),
    scope: z.enum(['university', 'institute', 'shared']),
    pyq_exam_type: z
      .enum(['mid_sem', 'end_sem', 'reappear', 'supplementary'])
      .optional(),
    session_label: z.string().trim().max(40).optional(),
    exam_year: z.coerce
      .number()
      .int()
      .min(1995)
      .max(2100)
      .optional(),
    title: z
      .string()
      .trim()
      .min(4, 'Title must be at least 4 characters')
      .max(160, 'Title is too long'),
    description: z.string().trim().max(600).optional(),
    storage_key: z.string().trim().min(1).optional(),
    file_size_bytes: z.number().int().positive().max(MAX_PDF_BYTES).optional(),
    google_drive_url: z.string().trim().optional(),
    youtube_url: z.string().trim().optional(),
    contributor_name: z.string().trim().max(100).optional(),
    class_or_teacher_source: z.string().trim().max(120).optional(),
    original_material_confirmed: z.boolean().default(false),
  })
  .superRefine((val, ctx) => {
    if (val.resource_type === 'pyq' && !val.pyq_exam_type) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['pyq_exam_type'],
        message: 'Select exam type for PYQs',
      });
    }

    if (val.resource_type === 'video_link') {
      if (!val.youtube_url || !extractYouTubeVideoId(val.youtube_url)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['youtube_url'],
          message: 'Enter a valid YouTube video URL',
        });
      }
    } else {
      const hasDrive = Boolean(val.google_drive_url);
      const hasStorage = Boolean(
        val.storage_key && val.storage_key.startsWith('pending/')
      );

      if (hasDrive && !extractGoogleDriveFileId(val.google_drive_url ?? '')) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['google_drive_url'],
          message: 'Enter a valid Google Drive file link',
        });
      } else if (!hasDrive && !hasStorage) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['google_drive_url'],
          message: 'Provide a Google Drive view-only link or upload a PDF',
        });
      }

      if (!val.original_material_confirmed) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['original_material_confirmed'],
          message:
            'Confirm that this material is original or permitted (no textbook scans or paid courses)',
        });
      }
    }
  });
