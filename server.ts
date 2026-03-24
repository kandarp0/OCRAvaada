import express from 'express';
import { createServer as createViteServer } from 'vite';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import dotenv from 'dotenv';
import * as pdf from 'pdf-parse';
import { Pool } from 'pg';

dotenv.config();

const upload = multer({ 
  dest: 'uploads/',
  limits: { fileSize: 50 * 1024 * 1024 } // 50MB
});

// PostgreSQL Connection Pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('render.com') || 
       process.env.DATABASE_URL?.includes('supabase.co') || 
       process.env.DATABASE_URL?.includes('neon.tech') ||
       process.env.NODE_ENV === 'production' 
       ? { rejectUnauthorized: false } : false
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle client', err);
});

async function initDatabase() {
  if (!process.env.DATABASE_URL) return;
  
  try {
    const client = await pool.connect();
    try {
      console.log('Initializing database schema...');
      await client.query(`
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS invoices (
            id TEXT PRIMARY KEY,
            user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
            file_name TEXT,
            invoice_number TEXT,
            issue_date TEXT,
            vendor_name TEXT,
            vendor_address TEXT,
            vendor_gstin TEXT,
            consignee_name TEXT,
            consignee_address TEXT,
            consignee_gstin TEXT,
            item_description TEXT,
            quantity TEXT,
            unit_price TEXT,
            amount TEXT,
            tax_amount TEXT,
            gst_rate TEXT,
            hsn_sac TEXT,
            total TEXT,
            signature_found BOOLEAN,
            signature_image TEXT,
            status TEXT,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );

        -- Seed Initial Users
        INSERT INTO users (id, name, email, password)
        VALUES 
        ('user_001', 'Kandarp Gangawat', 'kandarpgangawat@gmail.com', 'Kandarp$*02'),
        ('user_002', 'Dilip Sharma', 'deepsharma524@gmail.com', 'Gangawat*02')
        ON CONFLICT (email) DO UPDATE SET password = EXCLUDED.password;
      `);
      console.log('Database schema initialized successfully');
    } finally {
      client.release();
    }
  } catch (err) {
    console.error('Database initialization failed:', err);
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  // Ensure uploads directory exists
  const uploadDir = path.join(process.cwd(), 'uploads');
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  // Test database connection
  if (process.env.DATABASE_URL) {
    await initDatabase();
    pool.connect((err, client, release) => {
      if (err) {
        console.error('Error acquiring client', err.stack);
      } else {
        console.log('Successfully connected to PostgreSQL');
        release();
      }
    });
  } else {
    console.warn('DATABASE_URL is not defined. Database features will be unavailable.');
  }

  // Auth Middleware (Simple for demo)
  const getUserId = (req: express.Request) => req.headers['x-user-id'] as string;

  // API Routes
  app.post('/api/auth/register', async (req, res) => {
    const { email, password, name } = req.body;
    const id = Math.random().toString(36).substr(2, 9);
    try {
      await pool.query(
        'INSERT INTO users (id, email, password, name) VALUES ($1, $2, $3, $4)',
        [id, email, password, name || '']
      );
      res.json({ id, email, name });
    } catch (err) {
      res.status(400).json({ error: 'User already exists' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body;
    if (!process.env.DATABASE_URL) {
      console.error('DATABASE_URL is not set in environment variables');
      return res.status(500).json({ error: 'Database configuration missing. Please set DATABASE_URL in Secrets.' });
    }
    try {
      const result = await pool.query(
        'SELECT * FROM users WHERE email = $1 AND password = $2',
        [email, password]
      );
      const user = result.rows[0];
      if (user) {
        res.json({ id: user.id, email: user.email, name: user.name });
      } else {
        res.status(401).json({ error: 'Invalid email or password' });
      }
    } catch (err: any) {
      console.error('Login error:', err);
      // Provide more context in the error message for debugging
      let message = 'Database error';
      if (err.code === 'ECONNREFUSED') message = 'Could not connect to database server. Check if it is running and accessible.';
      if (err.code === '28P01') message = 'Database authentication failed. Check your username and password.';
      if (err.code === '3D000') message = 'Database does not exist.';
      
      res.status(500).json({ 
        error: `${message}. Details: ${err.message}`,
        code: err.code
      });
    }
  });

  app.get('/api/records', async (req, res) => {
    const userId = getUserId(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    
    try {
      const result = await pool.query(
        'SELECT * FROM invoices WHERE user_id = $1 ORDER BY created_at DESC',
        [userId]
      );
      // Map database snake_case to frontend camelCase
      const processed = result.rows.map((r: any) => ({
        id: r.id,
        fileName: r.file_name,
        invoiceNumber: r.invoice_number,
        issueDate: r.issue_date,
        vendorName: r.vendor_name,
        vendorAddress: r.vendor_address,
        vendorGSTIN: r.vendor_gstin,
        consigneeName: r.consignee_name,
        consigneeAddress: r.consignee_address,
        consigneeGSTIN: r.consignee_gstin,
        itemDescription: r.item_description,
        quantity: r.quantity,
        unitPrice: r.unit_price,
        amount: r.amount,
        taxAmount: r.tax_amount,
        gstRate: r.gst_rate,
        hsnSac: r.hsn_sac,
        total: r.total,
        signatureFound: !!r.signature_found,
        signatureImage: r.signature_image,
        status: r.status
      }));
      res.json(processed);
    } catch (err) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.post('/api/records', async (req, res) => {
    const userId = getUserId(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const record = req.body;
    
    try {
      const existing = await pool.query('SELECT id FROM invoices WHERE id = $1', [record.id]);

      if (existing.rows.length > 0) {
        await pool.query(`
          UPDATE invoices SET 
            file_name = $1, invoice_number = $2, issue_date = $3, vendor_name = $4, 
            vendor_address = $5, vendor_gstin = $6, consignee_name = $7, 
            consignee_address = $8, consignee_gstin = $9, item_description = $10, 
            quantity = $11, unit_price = $12, amount = $13, tax_amount = $14, 
            gst_rate = $15, hsn_sac = $16, total = $17, signature_found = $18, 
            signature_image = $19, status = $20
          WHERE id = $21 AND user_id = $22
        `, [
          record.fileName, record.invoiceNumber, record.issueDate, record.vendorName,
          record.vendorAddress, record.vendorGSTIN, record.consigneeName,
          record.consigneeAddress, record.consigneeGSTIN, record.itemDescription,
          record.quantity, record.unitPrice, record.amount, record.taxAmount,
          record.gstRate, record.hsnSac, record.total, record.signatureFound ? true : false,
          record.signatureImage, record.status, record.id, userId
        ]);
      } else {
        await pool.query(`
          INSERT INTO invoices (
            id, user_id, file_name, invoice_number, issue_date, vendor_name, 
            vendor_address, vendor_gstin, consignee_name, consignee_address, 
            consignee_gstin, item_description, quantity, unit_price, amount, 
            tax_amount, gst_rate, hsn_sac, total, signature_found, signature_image, status
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22)
        `, [
          record.id, userId, record.fileName, record.invoiceNumber, record.issueDate, 
          record.vendorName, record.vendorAddress, record.vendorGSTIN, record.consigneeName,
          record.consigneeAddress, record.consigneeGSTIN, record.itemDescription,
          record.quantity, record.unitPrice, record.amount, record.taxAmount,
          record.gstRate, record.hsnSac, record.total, record.signatureFound ? true : false,
          record.signatureImage, record.status
        ]);
      }
      res.json({ success: true });
    } catch (err) {
      console.error('Save error:', err);
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.delete('/api/records/:id', async (req, res) => {
    const userId = getUserId(req);
    const { id } = req.params;
    try {
      await pool.query('DELETE FROM invoices WHERE id = $1 AND user_id = $2', [id, userId]);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: 'Database error' });
    }
  });

  app.post('/api/extract-text', upload.array('documents'), async (req, res) => {
    try {
      const files = req.files as Express.Multer.File[];
      if (!files || files.length === 0) {
        return res.status(400).json({ error: 'No files uploaded' });
      }

      const results = await Promise.all(files.map(async (file) => {
        let extractedText = '';
        let fileType = file.mimetype;
        let base64Data = '';

        const buffer = fs.readFileSync(file.path);
        base64Data = buffer.toString('base64');

        // Extract text if possible for context, but rely on Gemini for visual/complex docs
        if (fileType === 'application/pdf') {
          try {
            // Handle different export formats for pdf-parse
            let parsePdf: any = pdf;
            if (typeof parsePdf !== 'function' && parsePdf.default) {
              parsePdf = parsePdf.default;
            }
            
            if (typeof parsePdf === 'function') {
              const data = await parsePdf(buffer);
              extractedText = data.text || '';
            } else {
              console.error('PDF Parse Error: pdf-parse is not a function', typeof parsePdf);
            }
          } catch (pdfErr) {
            console.error('PDF Parse Error:', pdfErr);
          }
        } else if (fileType.includes('spreadsheet') || fileType.includes('excel') || file.originalname.endsWith('.xlsx')) {
          try {
            const workbook = XLSX.read(buffer);
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];
            extractedText = XLSX.utils.sheet_to_txt(worksheet);
          } catch (xlErr) {
            console.error('Excel Parse Error:', xlErr);
          }
        } else if (fileType.includes('word') || file.originalname.endsWith('.docx')) {
          try {
            const result = await mammoth.extractRawText({ buffer });
            extractedText = result.value;
          } catch (wordErr) {
            console.error('Word Parse Error:', wordErr);
          }
        }

        // Clean up file
        try {
          fs.unlinkSync(file.path);
        } catch (err) {
          console.error('File cleanup error:', err);
        }

        return {
          fileName: file.originalname,
          fileType: fileType,
          text: extractedText,
          base64Data: base64Data
        };
      }));

      res.json(results);
    } catch (error) {
      console.error('Extraction error:', error);
      res.status(500).json({ error: 'Failed to process documents' });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static('dist'));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
