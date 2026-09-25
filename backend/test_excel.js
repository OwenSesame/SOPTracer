const xlsx = require('xlsx');
const workbook = xlsx.readFile('C:\\Users\\dedio\\Desktop\\SOPTracer\\TESTING 2 First semester (2024 - 2025).xlsx');
const sheetName = workbook.SheetNames[0];
const sheet = workbook.Sheets[sheetName];
const data = xlsx.utils.sheet_to_json(sheet, { header: 1 });
console.log('--- HEADERS (First few rows) ---');
console.log(data.slice(0, 3));
