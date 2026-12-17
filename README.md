# Naaga Foundation

A one-stop sanctuary for Naga and Sarpa traditions — homams and rituals, the private
Athmeeya Darsanam consultation with Ambotti Thampuran, and Satsang gatherings.

Built on the same Astro + Supabase + Vercel stack as nagayakshi.org, with an entirely
new visual identity (not shared with nagayakshi.org or bhavanisakthipeetam.com) and a
consultation/admin backend adapted from bhavanisakthipeetam.

## Status

**Phase 1 (in progress):** project scaffold, new brand identity (theme + logo), and
placeholder pages for every planned section.

**Phase 2 (pending):** Supabase project + schema, Athmeeya Darsanam booking flow,
admin panel (prasna workflow, events, devotees, satsang registration), real page
content, Razorpay/Resend/R2/Google Sheets accounts.

## Development

```bash
pnpm install
pnpm dev
```

## Environment

Copy `.env.example` to `.env` and fill in Naaga Foundation's own Supabase, Razorpay,
Resend, Cloudflare R2, and Google Sheets credentials (all separate from nagayakshi.org
and bhavanisakthipeetam's accounts).
