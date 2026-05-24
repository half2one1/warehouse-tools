const fs = require('fs');
const https = require('https');
const express = require('express');
const cors = require('cors');
const multer = require('multer');

// Import the Rust Wasm engine compiled for Node.js
const { process_stockpile } = require('core-engine');

const app = express();
const port = 8089;

app.use(cors({ origin: true }));
app.use(express.json());

const axios = require('axios');
const FormData = require('form-data');

// Use disk storage to avoid out-of-memory errors on large uploads
const upload = multer({ dest: 'uploads/' });

// NodeODM local endpoint
const NODEODM_URL = 'http://localhost:3001';

app.post('/api/calculate', upload.array('frames'), async (req, res) => {
    try {
        const { density } = req.body;
        const files = req.files;
        
        if (!files || files.length === 0) {
            return res.status(400).json({ error: 'Images are required' });
        }

        console.log(`Received ${files.length} frames for WebODM processing. Density: ${density}`);

        // Prepare FormData for WebODM
        const form = new FormData();
        
        // We MUST NOT use fast-orthophoto because it skips 3D mesh generation!
        // We need the .obj file, so we use low quality settings to speed it up instead.
        const options = [
            { name: "feature-quality", value: "lowest" },
            { name: "mesh-size", value: "50000" } // Generate a lightweight 3D mesh
        ];
        form.append('options', JSON.stringify(options));

        // Append all files
        for (const file of files) {
            form.append('images', fs.createReadStream(file.path), file.originalname);
        }

        // Submit task to NodeODM
        console.log("Submitting task to NodeODM...");
        const odmResponse = await axios.post(`${NODEODM_URL}/task/new`, form, {
            headers: {
                ...form.getHeaders()
            }
        });

        const uuid = odmResponse.data.uuid;
        console.log(`Task created with UUID: ${uuid}`);

        // Clean up uploaded files since NodeODM has them now
        for (const file of files) {
            fs.unlink(file.path, () => {});
        }

        res.json({
            uuid,
            message: "Task submitted to WebODM successfully"
        });
    } catch (error) {
        console.error('Error submitting to WebODM:', error.response?.data || error.message);
        res.status(500).json({ error: 'Internal server error during WebODM submission' });
    }
});

// Endpoint to poll task status
app.get('/api/task/:uuid/status', async (req, res) => {
    try {
        const { uuid } = req.params;
        const response = await axios.get(`${NODEODM_URL}/task/${uuid}/info`);
        res.json(response.data);
    } catch (error) {
        console.error('Error fetching task status:', error.message);
        res.status(500).json({ error: 'Failed to fetch status' });
    }
});

// Endpoint to download the resulting 3D model zip
app.get('/api/task/:uuid/download/mesh', async (req, res) => {
    try {
        const { uuid } = req.params;
        const downloadUrl = `${NODEODM_URL}/task/${uuid}/download/all.zip`;
        const response = await axios({ url: downloadUrl, method: 'GET', responseType: 'stream' });
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', `attachment; filename="webodm_mesh_${uuid}.zip"`);
        response.data.pipe(res);
    } catch (error) {
        console.error('Error downloading mesh zip:', error.message);
        res.status(500).json({ error: 'Failed to download mesh zip' });
    }
});

const AdmZip = require('adm-zip');

// Endpoint to fetch the direct .obj file for Three.js rendering
app.get('/api/task/:uuid/download/model.obj', async (req, res) => {
    try {
        const { uuid } = req.params;
        const downloadUrl = `${NODEODM_URL}/task/${uuid}/download/all.zip`;
        
        // Download the zip to a buffer
        const response = await axios({ url: downloadUrl, method: 'GET', responseType: 'arraybuffer' });
        
        const zip = new AdmZip(response.data);
        const zipEntries = zip.getEntries();
        
        // Find the .obj file in the zip
        const objEntry = zipEntries.find(entry => entry.entryName === 'odm_texturing/odm_textured_model_geo.obj');
        
        if (!objEntry) {
            return res.status(404).json({ error: 'OBJ file not found in WebODM output' });
        }
        
        const objData = zip.readFile(objEntry);
        
        res.setHeader('Content-Type', 'text/plain');
        res.setHeader('Access-Control-Allow-Origin', '*'); 
        res.send(objData);
    } catch (error) {
        console.error('Error fetching .obj file:', error.message);
        res.status(500).json({ error: 'Failed to fetch .obj file' });
    }
});

const options = {
  key: fs.readFileSync('server.key'),
  cert: fs.readFileSync('server.cert')
};

https.createServer(options, app).listen(port, () => {
  console.log(`Cloud Fallback Engine running at https://122.36.152.105:${port}`);
});
