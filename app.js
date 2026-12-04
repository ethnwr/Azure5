
const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

const uploadsDir = path.join(__dirname, 'storage', 'uploads');
const publicImagesDir = path.join(__dirname, 'storage', 'public-images');

fs.mkdirSync(uploadsDir, { recursive: true });
fs.mkdirSync(publicImagesDir, { recursive: true });

app.use(express.json());
app.use(express.static('public'));

// Public container: files can be opened directly
app.use('/public-images', express.static(publicImagesDir));

// HTTP Function: Hello
app.get('/api/hello', (req, res) => {
    const name = req.query.name || 'World';

    res.json({
        function: 'Hello',
        message: `Hello, ${name}!`,
        status: 'Success'
    });
});

// HTTP Function: Calculator
app.get('/api/calculator', (req, res) => {
    const a = Number(req.query.a);
    const b = Number(req.query.b);
    const op = req.query.op;

    if (
        req.query.a === undefined ||
        req.query.b === undefined ||
        !Number.isFinite(a) ||
        !Number.isFinite(b)
    ) {
        return res.status(400).json({
            error: 'Please provide valid numbers a and b'
        });
    }

    let result;

    switch (op) {
        case 'add':
            result = a + b;
            break;
        case 'subtract':
            result = a - b;
            break;
        case 'multiply':
            result = a * b;
            break;
        default:
            return res.status(400).json({
                error: 'Unsupported operation'
            });
    }

    res.json({
        function: 'Calculator',
        a,
        b,
        operation: op,
        result,
        status: 'Success'
    });
});

// File upload configuration
function createStorage(folder) {
    return multer.diskStorage({
        destination: (req, file, callback) => {
            callback(null, folder);
        },
        filename: (req, file, callback) => {
            const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
            callback(null, Date.now() + '-' + safeName);
        }
    });
}

const uploadPrivate = multer({
    storage: createStorage(uploadsDir),
    limits: { fileSize: 10 * 1024 * 1024 }
});

const uploadPublic = multer({
    storage: createStorage(publicImagesDir),
    limits: { fileSize: 10 * 1024 * 1024 }
});

// Upload to private container
app.post('/api/upload/private', uploadPrivate.single('file'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
    }

    res.json({
        message: 'File uploaded to private container',
        container: 'uploads',
        filename: req.file.filename,
        access: 'Private'
    });
});

// Upload to public container
app.post('/api/upload/public', uploadPublic.single('file'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
    }

    res.json({
        message: 'File uploaded to public container',
        container: 'public-images',
        filename: req.file.filename,
        access: 'Container',
        url: `/public-images/${encodeURIComponent(req.file.filename)}`
    });
});

// Get information about stored files
app.get('/api/files', (req, res) => {
    function getFiles(folder, container, access) {
        return fs.readdirSync(folder).map(filename => {
            const filePath = path.join(folder, filename);
            const stats = fs.statSync(filePath);

            return {
                container,
                filename,
                size: stats.size,
                access,
                url: access === 'Container'
                    ? `/public-images/${encodeURIComponent(filename)}`
                    : null
            };
        });
    }

    res.json({
        files: [
            ...getFiles(uploadsDir, 'uploads', 'Private'),
            ...getFiles(publicImagesDir, 'public-images', 'Container')
        ]
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`Server is running at http://localhost:${PORT}`);
});
