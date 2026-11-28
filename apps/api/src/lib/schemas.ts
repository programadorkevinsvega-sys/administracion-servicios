import { z } from 'zod';

export const providerValues = ['gmail', 'hotmail', 'outlook', 'yahoo', 'other'] as const;
export const accountStatusValues = ['active', 'disabled', 'burned'] as const;
export const platformCategoryValues = ['ai', 'ide', 'other'] as const;

const tagsSchema = z.array(z.string().trim().min(1).max(24)).max(20);

const accountFields = {
  email: z.string().trim().email().max(254),
  provider: z.enum(providerValues),
  label: z.string().trim().max(80).nullish(),
  notes: z.string().trim().max(2000).nullish(),
  recoveryPhone: z.string().trim().max(40).nullish(),
  recoveryEmail: z.string().trim().max(254).nullish(),
  password: z.string().max(256).nullish(),
  tags: tagsSchema,
  status: z.enum(accountStatusValues),
  platforms: z.array(z.string().min(1)).max(50),
};

export const createAccountSchema = z.object({
  ...accountFields,
  provider: accountFields.provider.default('other'),
  tags: accountFields.tags.default([]),
  status: accountFields.status.default('active'),
  platforms: accountFields.platforms.default([]),
});

export const updateAccountSchema = z
  .object({
    ...accountFields,
    clearPassword: z.boolean(),
  })
  .partial();

export const setRegistrationsSchema = z.object({
  platforms: z.array(z.string().min(1)).max(50),
});

const platformFields = {
  key: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_-]{1,40}$/),
  name: z.string().trim().min(1).max(80),
  category: z.enum(platformCategoryValues),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  defaultCooldownMinutes: z.number().int().min(1).max(43200),
  weeklyCooldownMinutes: z.number().int().min(1).max(43200).nullish(),
  notes: z.string().trim().max(500).nullish(),
};

export const createPlatformSchema = z.object({
  ...platformFields,
  category: platformFields.category.default('ai'),
  color: platformFields.color.default('#6366f1'),
  defaultCooldownMinutes: platformFields.defaultCooldownMinutes.default(300),
});

export const updatePlatformSchema = z
  .object({
    ...platformFields,
    active: z.boolean(),
  })
  .partial();

export const limitReasonValues = ['usage', 'weekly', 'custom', 'error'] as const;

export const createLimitSchema = z.object({
  accountId: z.string().min(1),
  platformId: z.string().min(1),
  reason: z.enum(limitReasonValues).default('usage'),
  durationMinutes: z.number().int().min(1).max(525600).optional(),
  resetsAt: z.string().datetime().optional(),
  note: z.string().trim().max(500).nullish(),
});

export const projectStatusValues = ['active', 'paused', 'done'] as const;

const projectLinkSchema = z.object({
  accountId: z.string().min(1),
  platformId: z.string().min(1),
  notes: z.string().trim().max(2000).nullish(),
});

const projectNameSchema = z.string().trim().min(1).max(120);
const projectNotesSchema = z.string().max(20000);

export const createProjectSchema = z.object({
  name: projectNameSchema,
  status: z.enum(projectStatusValues).default('active'),
  notes: projectNotesSchema.nullish(),
  links: z.array(projectLinkSchema).max(100).default([]),
});

export const updateProjectSchema = z.object({
  name: projectNameSchema.optional(),
  status: z.enum(projectStatusValues).optional(),
  notes: projectNotesSchema.nullish(),
  links: z.array(projectLinkSchema).max(100).optional(),
});
