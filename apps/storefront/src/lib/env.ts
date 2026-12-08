import { z } from 'zod'

const optionalUrl = z.union([z.literal(''), z.url({ protocol: /^https?$/ })]).optional()

const serverSchema = z.object({
  SHOPNEX_URL: optionalUrl,
  SHOPNEX_PUBLIC_URL: optionalUrl,
  SHOPNEX_PUBLISHABLE_KEY: z.string().optional(),
  APP_URL: optionalUrl,
})

const clientSchema = z.object({
  VITE_SHOPNEX_URL: optionalUrl,
  VITE_SHOPNEX_PUBLIC_URL: optionalUrl,
  VITE_SHOPNEX_PUBLISHABLE_KEY: z.string().optional(),
  VITE_SHOPNEX_LANGUAGE: z.string().optional(),
  DEV: z.boolean().optional(),
})

export function serverEnvironment() {
  return serverSchema.parse(typeof window === 'undefined' && typeof process !== 'undefined' ? process.env : {})
}

export function clientEnvironment() {
  const inlined = import.meta.env
  if (inlined?.VITE_SHOPNEX_URL || inlined?.VITE_SHOPNEX_PUBLIC_URL || typeof process === 'undefined') {
    return clientSchema.parse(inlined ?? {})
  }
  return clientSchema.parse({
    VITE_SHOPNEX_PUBLIC_URL: process.env.VITE_SHOPNEX_PUBLIC_URL ?? inlined?.VITE_SHOPNEX_PUBLIC_URL,
    VITE_SHOPNEX_URL: process.env.VITE_SHOPNEX_URL ?? inlined?.VITE_SHOPNEX_URL,
    VITE_SHOPNEX_PUBLISHABLE_KEY: process.env.VITE_SHOPNEX_PUBLISHABLE_KEY ?? inlined?.VITE_SHOPNEX_PUBLISHABLE_KEY,
    VITE_SHOPNEX_LANGUAGE: process.env.VITE_SHOPNEX_LANGUAGE ?? inlined?.VITE_SHOPNEX_LANGUAGE,
    DEV: inlined?.DEV,
  })
}

export const isDevelopment = () => Boolean(import.meta.env?.DEV)
