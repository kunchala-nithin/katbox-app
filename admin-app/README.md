# KatBox Admin App

Standalone Expo application for KatBox administrators. It uses Clerk Google OAuth and a separate KatBox Admin session. The backend must be deployed with the matching Admin login and authorization changes in `server/`.

## Setup

1. Install dependencies: `npm install`.
2. Add `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` to your local `.env` (never commit secret keys).
3. Run `eas init` in this folder to create a **separate EAS project**. Then add the generated project ID to `expo.extra.eas.projectId` in `app.json`. Do not reuse the Customer or Chef EAS project ID.
4. Configure the `katbox-admin` redirect URL in the same Clerk instance used by KatBox. Google OAuth must be enabled in Clerk.
5. Build a development or preview APK with EAS.

## Admin authorization

The Admin login endpoint only accepts a verified Clerk identity whose existing MongoDB User document has `isAdmin === true`. It does not create accounts or grant Admin privileges. All Admin API access is checked again by the backend.

## Firebase

`google-services.json` is the downloaded configuration for Firebase Android package `com.katbox.admin` in project `katbox-8737f`.
