# Swapping File Storage Providers

UniPYQ abstracts file operations behind `StorageProvider` (`src/features/storage/types.ts`). New uploads can use **Cloudflare R2** (default), **Backblaze B2**, **Supabase Storage**, or **Google Drive** without changing the resource form. Each resource keeps its provider so existing files continue to use their original storage.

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

## Option D: Google Drive

Follow [Google Drive setup](./setupdrive.md) for OAuth, the Supabase migration,
and deployment configuration. Set `STORAGE_PROVIDER=google_drive` and provide
the server-only `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and
`GOOGLE_REFRESH_TOKEN` variables.

New direct PDF uploads are stored privately in the connected account's
app-managed `UniPYQ` folder. Existing Drive links remain a separate submission
option and are not copied into that folder.
