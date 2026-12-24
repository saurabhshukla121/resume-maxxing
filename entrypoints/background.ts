export default defineBackground(() => {
  // Job pages are untrusted. Restrict settings and credentials to extension pages.
  void chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
  void chrome.storage.session.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
  void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
});
