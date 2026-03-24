-- PostgreSQL Schema for AvaadaOCR
-- You can run this script in pgAdmin 4 or any PostgreSQL client

-- Create Users Table
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create Invoices Table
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
