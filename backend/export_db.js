const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

async function exportDatabase() {
    try {
        await mongoose.connect('mongodb://127.0.0.1:27017/soptracer');
        console.log('Connected to MongoDB.');

        const db = mongoose.connection.db;
        const collections = await db.listCollections().toArray();
        
        const backupDir = path.join(require('os').homedir(), 'Desktop', 'SOPTracer_DB_Backup');
        if (!fs.existsSync(backupDir)){
            fs.mkdirSync(backupDir);
        }

        for (let colInfo of collections) {
            const colName = colInfo.name;
            const collection = db.collection(colName);
            const data = await collection.find({}).toArray();
            
            const filePath = path.join(backupDir, `${colName}.json`);
            fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
            console.log(`Exported collection: ${colName} -> ${filePath}`);
        }

        console.log('Database export completed successfully!');
        process.exit(0);
    } catch (err) {
        console.error('Error exporting database:', err);
        process.exit(1);
    }
}

exportDatabase();
