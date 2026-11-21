const { SSF } = require('xlsx');

const yearPattern = /\b(?:19|20)\d{2}(?:\s*-\s*(?:19|20)\d{2})?\b/;

function readSpreadsheetBirthday(value, date1904) {
  if (value instanceof Date) return Number.isNaN(+value) ? null : value;

  let year;
  let month;
  let day;
  if (typeof value === 'number') {
    const excelDate = SSF.parse_date_code(value, { date1904 });
    if (!excelDate) return null;
    ({ y: year, m: month, d: day } = excelDate);
  } else {
    const text = String(value ?? '').trim();
    const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
    const slash = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
    if (iso) [, year, month, day] = iso.map(Number);
    else if (slash) [, month, day, year] = slash.map(Number);
    else return null;
  }

  if (year < 1900 || year > new Date().getUTCFullYear()) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day &&
    date <= new Date() ? date : null;
}

function readSpreadsheetYear(value) {
  return String(value ?? '').match(yearPattern)?.[0].replace(/\s+/g, '') ?? null;
}

function withoutSpreadsheetYear(value) {
  return String(value ?? '').replace(yearPattern, '').replace(/[-()]/g, '').trim();
}

function readGraduationYear(row, batchYear) {
  const value = [row.YEARGRADUATED, row.GRADUATIONYEAR, row.YEARLEVEL, row.DATE, row.BATCHYEAR]
    .find(cell => String(cell ?? '').trim());
  return value === undefined ? batchYear : readSpreadsheetYear(value);
}

module.exports = { readSpreadsheetBirthday, readSpreadsheetYear, withoutSpreadsheetYear, readGraduationYear };
