// import express from 'express';
// import cors from 'cors';
// import multer from 'multer';
// import { spawn } from 'child_process';
// import path from 'path';
// import fs from 'fs';
// import { fileURLToPath } from 'url';

// const app = express();
// const port = 5000;
// const fs = require('fs');
// const path = require('path');

// // Create uploads and results folders if not exist
// const uploadDir = path.join(__dirname, 'uploads');
// const resultsDir = path.join(__dirname, 'results');

// if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);
// if (!fs.existsSync(resultsDir)) fs.mkdirSync(resultsDir);

// // --- Middleware ---
// app.use(cors());
// app.use(express.json());

// const __filename = fileURLToPath(import.meta.url);
// const __dirname = path.dirname(__filename);

// // --- Static File Serving ---
// app.use(express.static(path.join(__dirname, '../frontend')));
// app.use('/results', express.static(path.join(__dirname, 'results')));

// // --- File Upload Setup (Multer) ---
// const storage = multer.diskStorage({
//     destination: (req, file, cb) => cb(null, 'uploads/'),
//     filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
// });
// const upload = multer({ storage: storage });

// // --- API Endpoint ---
// app.post('/analyze', upload.single('dataset'), (req, res) => {
//     console.log(`[${new Date().toISOString()}] Received request for /analyze`);
    
//     if (!req.file) {
//         console.error('-> No file uploaded.');
//         return res.status(400).json({ error: 'No dataset file uploaded.' });
//     }

//     const filePath = req.file.path;
//     console.log(`-> File uploaded to: ${filePath}`);
//     console.log('-> Spawning Python script...');

//     const pythonProcess = spawn('python', ['model.py', filePath]);

//     let pythonError = '';

//     pythonProcess.stdout.on('data', (data) => {
//         console.log(`[Python STDOUT]: ${data}`);
//     });

//     pythonProcess.stderr.on('data', (data) => {
//         // Log Python errors for debugging
//         console.error(`[Python STDERR]: ${data}`);
//         pythonError += data.toString();
//     });

//     pythonProcess.on('close', (code) => {
//         console.log(`-> Python script finished with exit code ${code}`);

//         // Clean up uploaded file
//         fs.unlink(filePath, (err) => {
//             if (err) console.error(`-> Failed to delete uploaded file: ${err}`);
//         });

//         if (code !== 0) {
//             console.error('-> Python script failed.');
//             return res.status(500).json({
//                 error: 'An error occurred during model analysis.',
//                 // Send the actual Python error to the frontend
//                 details: pythonError || 'Unknown error from Python script.'
//             });
//         }
        
//         try {
//             console.log('-> Reading results from metrics.json...');
//             const resultsPath = path.join(__dirname, 'results/metrics.json');
//             const analysisResults = JSON.parse(fs.readFileSync(resultsPath));
//             console.log('-> Sending results to client.');
//             res.json(analysisResults);
//         } catch (err) {
//             console.error('-> Failed to read or parse results file.', err);
//             res.status(500).json({ error: 'Failed to read analysis results.', details: err.message });
//         }
//     });
// });

// app.listen(port, () => {
//     console.log(`🚀 Server running on http://localhost:${port}`);
// });

import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const app = express();

// ✅ Use Render’s dynamic port or fallback to 5000
const PORT = process.env.PORT || 5000;

// ✅ Define __dirname correctly
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ✅ Create uploads and results folders if not exist
const uploadDir = path.join(__dirname, 'uploads');
const resultsDir = path.join(__dirname, 'results');

if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);
if (!fs.existsSync(resultsDir)) fs.mkdirSync(resultsDir);

// --- Middleware ---
app.use(cors());
app.use(express.json());

// --- Serve static frontend ---
app.use(express.static(path.join(__dirname, '../frontend')));
app.use('/results', express.static(resultsDir));

// --- File Upload Setup (Multer) ---
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage });

// --- API Endpoint ---
app.post('/analyze', upload.single('dataset'), (req, res) => {
  console.log(`[${new Date().toISOString()}] Received /analyze`);

  if (!req.file) {
    console.error('-> No file uploaded.');
    return res.status(400).json({ error: 'No dataset file uploaded.' });
  }

  const filePath = req.file.path;
  console.log(`-> File uploaded: ${filePath}`);
  console.log('-> Running Python script...');

  // ✅ Use full path to model.py
  const modelPath = path.join(__dirname, 'model.py');
  const pythonProcess = spawn('python', [modelPath, filePath]);

  let pythonError = '';

  pythonProcess.stdout.on('data', (data) => {
    console.log(`[Python STDOUT]: ${data}`);
  });

  pythonProcess.stderr.on('data', (data) => {
    console.error(`[Python STDERR]: ${data}`);
    pythonError += data.toString();
  });

  pythonProcess.on('close', (code) => {
    console.log(`-> Python exited with code ${code}`);

    // Cleanup temporary upload
    fs.unlink(filePath, (err) => {
      if (err) console.error(`-> Failed to delete uploaded file: ${err}`);
    });

    if (code !== 0) {
      console.error('-> Python script failed.');
      return res.status(500).json({
        error: 'An error occurred during model analysis.',
        details: pythonError || 'Unknown Python error.'
      });
    }

    try {
      const resultsPath = path.join(resultsDir, 'metrics.json');
      const analysisResults = JSON.parse(fs.readFileSync(resultsPath, 'utf8'));
      console.log('-> Sending results to client.');
      res.json(analysisResults);
    } catch (err) {
      console.error('-> Failed to read results file.', err);
      res.status(500).json({ error: 'Failed to read analysis results.', details: err.message });
    }
  });
});

// --- Start server ---
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
