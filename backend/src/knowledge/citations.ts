import { z } from "zod";

export const citationSchema = z.object({
  sourceId: z.string().min(1),
  title: z.string().min(1),
  url: z.string().url().nullable(),
  section: z.string().nullable(),
  versionId: z.string().min(1),
});

export type Citation = z.infer<typeof citationSchema>;

export function validateCitations(value: unknown): Citation[] {
  return z.array(citationSchema).parse(value);
}
