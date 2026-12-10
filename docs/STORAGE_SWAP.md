# Swapping File Storage Providers

UniPYQ abstracts all file operations behind `StorageProvider` (`src/features/storage/types.ts`). You can switch between **Cloudflare R2** (default), **Backblaze B2**, and **Supabase Storage** without changing application code.

## Option A: Cloudflare R2 (Default, 10 GB Free)
May require a payment card on file to activate R2.
```env
STORAGE_PROVIDER=r2
R2_ACCOUNT_ID=...
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
R2_PRIVATE_BUCKET=unipyq-private
R2_PUBLIC_BUCKET=unipyq-public
R2_PUBLIC_BASE_URL=https://cdn.example.com
```

## Option B: Supabase Storage (No Card Required, 1 GB Free)
Create two buckets in Supabase Storage: `unipyq-private` (private) and `unipyq-public` (public).
```env
STORAGE_PROVIDER=supabase
```
Requires `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.

## Option C: Backblaze B2 (S3-Compatible, 10 GB Free)
```env
STORAGE_PROVIDER=b2
B2_ENDPOINT=https://s3.us-west-004.backblazeb2.com
B2_REGION=us-west-004
B2_ACCESS_KEY_ID=...
B2_SECRET_ACCESS_KEY=...
B2_PRIVATE_BUCKET=unipyq-private
B2_PUBLIC_BUCKET=unipyq-public
B2_PUBLIC_BASE_URL=https://f004.backblazeb2.com/file/unipyq-public
```
