function syncEmploymentSummary(alumni, current) {
  alumni.employmentSource = 'alumni';
  alumni.employmentStatus = current ? 'Employed' : 'Unemployed';
  alumni.companyName = current?.companyName ?? '';
  alumni.jobTitle = current?.jobTitle ?? '';
  alumni.employmentForm = current?.employmentForm ?? '';
  alumni.employmentStage = current?.employmentStage ?? '';
  alumni.employmentType = current?.employmentType ?? 'N/A';
  alumni.salaryRange = current?.salaryRange ?? 'N/A';
  alumni.jobStability = current?.jobStability ?? null;
  alumni.fieldRelevance = current?.fieldRelevance ?? null;
  if (!current) alumni.timeframeToJob = 'N/A';
}

function markCurrentJob(alumni, job) {
  for (const entry of alumni.employmentHistory) {
    entry.isCurrent = entry === job;
  }
  if (job) job.endDate = 'Present';
  syncEmploymentSummary(alumni, job);
}

module.exports = { markCurrentJob, syncEmploymentSummary };
