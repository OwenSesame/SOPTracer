const Alumni = require('../models/Alumni');
const AlumniProgram = require('../models/AlumniProgram');

const pendingVerified = { approvalStatus: 'pending', isVerified: true };

async function ensureApprovalProgram(alumni) {
  if (!alumni.programTaken) return;

  const filter = { alumniId: alumni._id, programTaken: alumni.programTaken };
  try {
    await AlumniProgram.updateOne(filter, {
      $setOnInsert: {
        yearGraduated: alumni.yearCompleted || null,
        semester: alumni.semester || 'N/A',
        isCompleted: alumni.userType !== 'present_taker',
        approvalLink: true
      }
    }, { upsert: true });
  } catch (error) {
    if (error.code !== 11000 || !(await AlumniProgram.exists(filter))) throw error;
  }
}

async function approveRegistration(alumni, adminId) {
  if (alumni.isVerified !== true || !['pending', 'approved'].includes(alumni.approvalStatus)) {
    return { status: 'ineligible' };
  }

  await ensureApprovalProgram(alumni);
  if (alumni.approvalStatus === 'approved') return { status: 'already_approved' };

  const updated = await Alumni.findOneAndUpdate({
    _id: alumni._id, ...pendingVerified, __v: alumni.__v ?? { $exists: false }
  }, {
    approvalStatus: 'approved',
    approvedAt: new Date(),
    approvedBy: adminId,
    rejectionReason: null,
    requiresPasswordChange: false,
    $inc: { __v: 1 }
  }, { new: true });
  if (updated) return { status: 'approved', alumni: updated };

  const approved = await Alumni.exists({ _id: alumni._id, approvalStatus: 'approved', isVerified: true });
  return { status: approved ? 'already_approved' : 'ineligible' };
}

function rejectRegistration(id, reason) {
  return Alumni.findOneAndUpdate({ _id: id, ...pendingVerified }, {
    approvalStatus: 'rejected', rejectionReason: reason, $inc: { __v: 1 }
  }, { new: true });
}

module.exports = { pendingVerified, approveRegistration, rejectRegistration };
