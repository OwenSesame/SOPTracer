const Alumni = require('../models/Alumni');

const clean = value => String(value ?? '').trim();
const key = value => clean(value).toLowerCase().replace(/\s+/g, '_');
const missing = new Set(['', 'n/a', 'null', 'unknown']);

function rating(value) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 1 && number <= 5 ? number : null;
}

function reportedText(value) {
  const text = clean(value);
  return missing.has(text.toLowerCase()) ? '' : text;
}

function enumValue(field, value) {
  const values = Alumni.schema.path(field).enumValues;
  return values.find(option => key(option) === key(value)) || 'N/A';
}

function spreadsheetEmployment(row) {
  const status = key(row.EMPLOYMENTSTATUS);
  const employed = ['employed', 'yes', '1', 'true', 'active'].includes(status);
  const unemployed = ['unemployed', 'no', '0', 'false'].includes(status);
  const companyName = employed ? reportedText(row.COMPANY || row.COMPANYNAME || row.COMPANYEMPLOYER) : '';
  const jobTitle = employed ? reportedText(row.JOBTITLE || row.TITLE || row.CURRENTJOBTITLE) : '';
  return {
    employmentStatus: employed ? 'Employed' : unemployed ? 'Unemployed' : 'Unknown',
    employmentSource: 'spreadsheet',
    companyName,
    jobTitle,
    timeframeToJob: employed ? enumValue('timeframeToJob', row.TIMEFRAME || row.TIMEFRAMETOFIRSTJOB) : 'N/A',
    salaryRange: employed ? enumValue('salaryRange', row.SALARY || row.SALARYRANGE) : 'N/A',
    jobStability: employed ? rating(row.JOBSTABILITY) : null,
    employmentType: employed ? enumValue('employmentType', row.EMPLOYMENTTYPE) : 'N/A',
    fieldRelevance: employed ? rating(row.FIELDRELEVANCE ?? row.FIELDALIGNMENT15) : null,
    employmentForm: employed ? clean(row.EMPLOYMENTFORM || row.SECTOR) : '',
    employmentStage: employed ? clean(row.EMPLOYMENTSTAGE || row.STAGE) : ''
  };
}

function spreadsheetCertificate(value) {
  const certificate = clean(value);
  return missing.has(certificate.toLowerCase()) ? null : certificate;
}

module.exports = { spreadsheetEmployment, spreadsheetCertificate };
