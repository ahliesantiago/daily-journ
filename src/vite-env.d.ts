/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/react" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string
  /** The public key notifications are signed with. Without it, notifications are off */
  readonly VITE_VAPID_PUBLIC_KEY?: string
}

/** Different for each build of the app */
declare const __BUILD_ID__: string
