// Where the admin panel saves. Publishing makes one commit to this branch of this GitHub repository:
// the edited cards in content/calendar/, any new images and clips, and the rebuilt js/cms.js.
// Set `branch` to the branch GitHub Pages publishes the site from.
window.ADMIN_CONFIG = {
  owner: 'haneef-37',
  repo: '37degree-site',
  branch: 'projects-view',
  // false: the panel opens without a sign-in, on a copy of the site running on your own computer; only Publish asks for it.
  // Set to true once the site is live, so the panel always reads and saves through GitHub.
  signIn: false,
};
