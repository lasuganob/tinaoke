# Karaoke App — Base Template

Minimal base application template built with Next.js (App Router), React, TypeScript (strict mode), Tailwind CSS, shadcn/ui, Lucide React, and ESLint.

## Stack

- **Framework:** Next.js `16.5.3` (App Router, Turbopack)
- **UI Library:** React `19.3.1`
- **Language:** TypeScript (strict mode)
- **Styling:** Tailwind CSS v4 (configured via `@tailwindcss/turbopack` in `next.config.ts`)
- **Components:** shadcn/ui (`base-nova`, neutral base color, CSS variables)
- **Icons:** Lucide React
- **Linting:** ESLint (`eslint-config-next`)
- **Package Manager:** npm

## Scripts

```bash
npm run dev    # Start the development server
npm run build  # Build for production
npm run start  # Start the production server
npm run lint   # Run ESLint
```

## Directory Structure

```text
├── public/
├── src/
│   ├── app/
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   └── ui/
│   ├── config/
│   ├── features/
│   ├── hooks/
│   ├── lib/
│   │   └── utils.ts
│   └── types/
├── components.json
├── eslint.config.mjs
├── next.config.ts
├── package.json
├── package-lock.json
└── tsconfig.json
```

> Note: Next.js 16.5 uses `@tailwindcss/turbopack` in `next.config.ts` instead of a standalone `postcss.config.mjs` file.
