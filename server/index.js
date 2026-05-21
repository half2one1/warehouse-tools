const express = require('express');
const cors = require('cors');
const multer = require('multer');

// Import the Rust Wasm engine compiled for Node.js
const { process_stockpile } = require('core-engine');

const app = express();
const port = 3000;

app.use(cors());
app.use(express.json());

// Set up memory storage for mock image uploads
const upload = multer({ storage: multer.memoryStorage() });

app.post('/api/calculate', upload.array('frames'), (req, res) => {
    try {
        const { density } = req.body;
        const framesCount = req.files ? req.files.length : req.body.framesCount || 0;
        
        if (!density) {
            return res.status(400).json({ error: 'Density is required' });
        }

        const densityVal = parseFloat(density);

        // In a real scenario, we would pass the actual frame buffers to the engine.
        // For this architecture proof-of-concept, we pass the count.
        console.log(`Processing fallback for ${framesCount} frames at density ${densityVal}`);
        
        const calculation = process_stockpile(framesCount, densityVal);

        res.json({
            volume_m3: calculation.volume_m3,
            weight_kg: calculation.weight_kg
        });
    } catch (error) {
        console.error('Error in fallback processing:', error);
        res.status(500).json({ error: 'Internal server error during processing' });
    }
});

app.listen(port, () => {
    console.log(`Cloud Fallback Engine running at http://localhost:${port}`);
});
