/* Release-controlled configuration. This file is not exposed in app Settings. */
window.LND_RELEASE_CONFIG = Object.freeze({
  candidateId: 'v16.5.13-auth-deferred.1',
  authenticationEnabled: false
});
window.__lndCandidateVersion = window.LND_RELEASE_CONFIG.candidateId;
