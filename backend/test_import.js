const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Alumni = require('./models/Alumni');
const AlumniProgram = require('./models/AlumniProgram');
const { normalizeProgramName } = require('./routes/admin'); // wait, normalizeProgramName is not exported.

// I will just copy the normalize logic for this test.
