import { z } from 'zod';

export const issueCategorySchema = z.enum([
  'road_damage',
  'garbage_overflow',
  'water_leakage',
  'broken_streetlights',
  'drainage_problems',
  'public_safety_hazards',
  'infrastructure_damage',
  'other',
]);

export const safeIdRegex = /^[a-zA-Z0-9_-]+$/;

export const reportSubmissionSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(140, 'Title must be 140 characters or fewer'),
  description: z
    .string()
    .trim()
    .min(10, 'Provide at least 10 characters describing the issue')
    .max(2000, 'Description must be 2000 characters or fewer'),
  category: issueCategorySchema,
  latitude: z.number().min(-90, 'Latitude out of range').max(90, 'Latitude out of range'),
  longitude: z.number().min(-180, 'Longitude out of range').max(180, 'Longitude out of range'),
  address: z.string().trim().min(2, 'Enter a street address or landmark').max(240, 'Address must be 240 characters or fewer'),
  isAnonymous: z.boolean().default(false),
  contactEmail: z.string().trim().email('Enter a valid email').max(180).optional().or(z.literal('')),
  contactPhone: z.string().trim().max(40).optional().or(z.literal('')),
  imageUrls: z.array(z.string().max(2000)).max(3, 'Maximum 3 photos allowed').default([]),
});

export const workOrderSchema = z.object({
  incidentId: z.string().regex(safeIdRegex, 'Invalid incident ID').max(64),
  departmentId: z.string().trim().min(1, 'Select a department').max(80),
  teamId: z.string().trim().max(80).optional().or(z.literal('')),
  title: z.string().trim().min(3, 'Enter a work order title').max(160),
  instructions: z.string().trim().min(5, 'Add field instructions').max(1500),
  urgency: z.enum(['low', 'medium', 'high', 'critical']),
});

export const feedbackSchema = z.object({
  rating: z.number().min(1).max(5),
  comment: z.string().trim().max(600).optional().or(z.literal('')),
});

export function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const escaped = str.replace(/"/g, '""');
  const trimmed = /^[=+\-@\t\r]/.test(escaped) ? `'${escaped}` : escaped;
  return `"${trimmed}"`;
}
