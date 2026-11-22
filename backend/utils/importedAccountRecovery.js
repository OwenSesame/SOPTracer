const { isPlaceholderEmail } = require('./emailAddress');

function canClaimImportedAccount(alumni) {
  return Boolean(alumni?.batchId && alumni.approvalStatus === 'approved' &&
    alumni.requiresPasswordChange && !alumni.importedAccountClaimId && isPlaceholderEmail(alumni.email));
}

module.exports = { canClaimImportedAccount };
