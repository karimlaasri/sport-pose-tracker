# API Specification

The backend is a small Express API used by the frontend. Its main responsibility is to create signed upload URLs for video uploads to Supabase Storage.

Base URL in local development:

```text
http://localhost:4000
```

Base URL through Docker/Nginx:

```text
http://localhost:8080/api
```

## GET `/api/health`

Health check endpoint for verifying that the backend is running.

### Request

```http
GET /api/health
```

### Response `200 OK`

```json
{
  "ok": true,
  "message": "Backend is running"
}
```

## POST `/api/getUploadUrl`

Creates a signed Supabase Storage upload URL for a recorded video.

The frontend calls this endpoint before uploading the WebM recording. The backend validates the Supabase access token, creates a user-specific video path, and returns the signed upload information.

### Authentication

Required header:

```http
Authorization: Bearer <supabase_access_token>
```

The backend validates this token with Supabase Auth.

### Request Body

```json
{
  "sessionId": "2f4a8e4a-7f4d-4a13-bc3d-4d6d3db7b3fd"
}
```

### Successful Response `200 OK`

```json
{
  "path": "<user-id>/pose-session-<session-id>.webm",
  "signedUrl": "<supabase-signed-upload-url>",
  "token": "<supabase-upload-token>"
}
```

### Error Responses

Missing authorization token:

```json
{
  "error": "Missing authorization token."
}
```

Invalid user token:

```json
{
  "error": "Invalid user token."
}
```

Missing session ID:

```json
{
  "error": "Missing sessionId."
}
```

Supabase or server error:

```json
{
  "error": "Failed to create upload URL."
}
```

## Notes

- The backend does not permanently store the video file itself.
- The generated path is scoped by Supabase user ID.
- The frontend uses the returned token with Supabase Storage `uploadToSignedUrl`.
