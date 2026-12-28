import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'Resume Maxxing',
    description: 'Tailor a truthful one-page software engineering resume for the job you are viewing.',
    // tabs identifies the active site's URL; it does not grant access to page contents.
    permissions: ['storage', 'activeTab', 'scripting', 'sidePanel', 'tabs'],
    optional_host_permissions: ['https://*/*', 'http://*/*'],
    content_security_policy: {
      extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self';",
    },
    minimum_chrome_version: '116',
    action: { default_title: 'Resume Maxxing' },
  },
});
