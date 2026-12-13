# Google Drive storage setup

UniPYQ can save new direct PDF uploads to a private `UniPYQ` folder in one
Google Workspace Drive account. Existing storage providers and the existing
**Google Drive Link (View-Only)** submission option remain available.

Managed Drive files stay private in Google Drive. After moderation approves a
resource, UniPYQ streams it through its own file route; the route serves only
approved resources and supports byte ranges for PDF viewing and downloads.
This avoids granting public Drive permissions to uploaded files.

Existing pasted Drive links are not copied into the managed folder. They keep
using the current link workflow and must already be viewable by the intended
audience.

## 1. Prepare Google Workspace and Cloud

Use the Google Workspace account that should own UniPYQ uploads.

1. In Google Cloud Console, create or select a project controlled by the
   college.
2. Enable **Google Drive API** for that project.
3. Configure the OAuth consent screen. Choose **Internal** only when the Cloud
   project belongs to the correct Workspace organization. Ask the Workspace
   administrator to allow the OAuth app if the organization restricts
   third-party applications.
4. Create an OAuth client ID of type **Web application**.
5. Add this exact authorized redirect URI for the one-time token setup:

   ```text
   https://developers.google.com/oauthplayground
   ```

6. Save the OAuth client ID and client secret somewhere secure. Do not put
   either value in source code or a `NEXT_PUBLIC_` variable.

## 2. Obtain a refresh token

The app uses the least-privilege `drive.file` scope. It can manage files and the
folder it creates for UniPYQ; it does not gain access to every existing file in
the account merely because a Drive URL is pasted into the app.

1. Open [Google OAuth 2.0 Playground](https://developers.google.com/oauthplayground).
2. Open the settings gear and enable **Use your own OAuth credentials**. Enter
   the client ID and client secret created above, and enable offline access if
   that option is shown.
3. In the scope field, enter:

   ```text
   https://www.googleapis.com/auth/drive.file
   ```

4. Authorize the API while signed in to the Workspace account that should own
   the UniPYQ folder.
5. Exchange the authorization code for tokens and copy the **refresh token**.
1//047ZpvjfF1wTYCgYIARAAGAQSSQF-L9Irh6oPe5Nm8H3B2AQp3SugJjHoS_xBm4fpjOYKV0y_VII1BhD1Yk706AQNNqffMNEHYQ61zQXMol9XYnTwMw2Hvj2S9mE
   Keep this token private. If Google does not return one, revoke the existing
   grant for the app and repeat the authorization with offline access enabled.

The redirect URI is needed to obtain the token; the running UniPYQ server does
not need a redirect route. The refresh token can be revoked by Google or the
Workspace administrator, so repeat this authorization if uploads begin
reporting that Drive authorization has expired.

## 3. Apply the Supabase migration

Apply
[`0009_resource_upload_sessions.sql`](../supabase/migrations/0009_resource_upload_sessions.sql)
to the UniPYQ Supabase project before deploying the new upload flow.

- If you use the Supabase CLI, run `supabase db push` from the repository root.
- Otherwise, open **Supabase Dashboard → SQL Editor**, paste the contents of
  that migration file, and run it against the correct project.

The table stores upload ownership, target subject, expected size, and expiry.
It does not store OAuth tokens or resumable upload URLs. Access is restricted to
the server-side service role.

## 4. Configure local development

Add these server-only values to `.env.local`:

```env
STORAGE_PROVIDER=google_drive
GOOGLE_CLIENT_ID=your-oauth-client-id
GOOGLE_CLIENT_SECRET=your-oauth-client-secret
GOOGLE_REFRESH_TOKEN=your-workspace-refresh-token
```

Keep the existing Supabase variables configured. Do not prefix any Google
credential with `NEXT_PUBLIC_`, commit `.env.local`, or paste tokens into chat,
issues, logs, or source files.

The integration creates a folder named **UniPYQ** in the connected account's
Drive when the first managed upload begins, then places new direct PDF uploads
there. The app creates and remembers the folder through Drive's app-specific
file access. Do not create a separate folder manually for this integration.

Restart the local Next.js server after changing environment variables.

## 5. Configure the deployed app

In **Vercel → Project → Settings → Environment Variables**, set the same four
variables for the environment(s) where Drive uploads should be enabled:

- `STORAGE_PROVIDER=google_drive`
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GOOGLE_REFRESH_TOKEN`

Keep the Supabase URL, anon key, and service-role key configured as before.
Add Google secrets only to the required Production/Preview environments, then
redeploy so the serverless functions receive them.

## 6. Verify setup

Use a harmless test PDF and an account authorized to upload resources.

1. Submit through **Direct PDF Upload**. The alternative **Google Drive Link
   (View-Only)** option should still be present.
2. Confirm a `UniPYQ` folder appears in the connected Workspace account and
   contains the new PDF.
3. Confirm the resource enters the normal moderation workflow and cannot be
   viewed through UniPYQ while pending.
4. Approve it as a moderator/admin, then confirm the UniPYQ viewer and download
   work.
5. Test a PDF larger than a few MB and use the PDF viewer's page navigation or
   seek controls to exercise range requests.
6. Submit a separate existing public Drive link to confirm the legacy link
   workflow still works.

The browser uploads directly to Google's resumable session URL. If browser
developer tools report a CORS/preflight error during the `PUT`, do not assume
the upload succeeded. Keep the existing link option or switch `STORAGE_PROVIDER`
back to the previous provider while the upload path is investigated. The app's
own CORS settings cannot grant permission on Google's upload endpoint.

## 7. Data behavior and rollback

- New direct PDF uploads use the configured storage provider. With
  `STORAGE_PROVIDER=google_drive`, they are placed in the managed `UniPYQ`
  folder.
- Existing resources retain their recorded storage provider and remain
  readable when switching the default provider.
- Pasted Google Drive links remain external links. They are not imported,
  copied, or re-shared by the app.
- Pending managed uploads stay private in Drive. Approval makes the file
  available through the approved-resource API route; it does not create an
  `anyone:reader` Drive permission.
- Moderation rejection/removal uses the resource's recorded provider to delete
  the managed file, matching the existing storage lifecycle.

To pause Drive uploads, change `STORAGE_PROVIDER` back to the previous value
locally and in Vercel, then restart/redeploy. Do not delete the OAuth
credentials or Drive folder while UniPYQ still has approved Drive-backed
resources. Those resources continue to use Drive until they are migrated or
removed.

## Troubleshooting

| Symptom | Check |
|---|---|
| Google Drive is not configured | Set all three Google OAuth variables server-side and restart/redeploy. |
| Authorization expired | Re-authorize the same Workspace account and replace `GOOGLE_REFRESH_TOKEN`. |
| Google Drive access is blocked | Confirm Drive API is enabled and ask Workspace IT to allow the OAuth app. |
| Upload-session verification fails | Apply the upload-session migration and retry with a new upload. |
| PDF signature/size is rejected | Confirm the selected file is a non-empty PDF no larger than 15 MB. |
| Browser reports CORS/preflight failure | Keep using the link method or previous provider; Google's upload endpoint must allow the browser request. |
| Existing file is missing after switching | Check its `storage_provider`; do not delete the old provider's credentials/buckets during migration. |
