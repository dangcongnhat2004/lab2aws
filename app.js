require('dotenv').config();
const express = require('express');
const mysql = require('mysql2/promise');
const crypto = require('crypto');

const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

const app = express();
app.use(express.json({ limit: '10mb' }));

const PORT = process.env.PORT || 3000;

// MySQL pool
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME || 'reviewsdb',
  connectionLimit: 5
});

// S3
const region = process.env.AWS_REGION || 'ap-southeast-1';
const bucket = process.env.S3_BUCKET;
const prefix = (process.env.S3_PREFIX || 'uploads/').replace(/^\/+/, '').replace(/\/+$/, '') + '/';

const s3 = new S3Client({ region });

app.get('/health', (req, res) => res.send('ok'));

app.get('/api/reviews', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const [rows] = await conn.query(
      `SELECT id,title,category,rating,author,avatar,image_url AS imageUrl,excerpt,created_at
       FROM reviews ORDER BY id DESC LIMIT 50`
    );
    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'DB_ERROR' });
  } finally {
    conn.release();
  }
});

app.get('/api/reviews/:id', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const [rows] = await conn.query('SELECT * FROM reviews WHERE id=?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'NOT_FOUND' });
    res.json(rows[0]);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'DB_ERROR' });
  } finally {
    conn.release();
  }
});

app.post('/api/reviews', async (req, res) => {
  const { title, category, rating, author, avatar, imageUrl, excerpt, content } = req.body || {};
  if (!title || !category || !rating || !author) {
    return res.status(400).json({ error: 'MISSING_FIELDS' });
  }
  const conn = await pool.getConnection();
  try {
    const [result] = await conn.query(
      `INSERT INTO reviews(title, category, rating, author, avatar, image_url, excerpt, content)
       VALUES(?,?,?,?,?,?,?,?)`,
      [title, category, Number(rating), author, avatar || '', imageUrl || '', excerpt || '', content || '']
    );
    res.json({ id: result.insertId });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'DB_ERROR' });
  } finally {
    conn.release();
  }
});

// Presigned URL for S3 uploads
app.post('/api/upload-url', async (req, res) => {
  try {
    if (!bucket) return res.status(400).json({ error: 'S3_NOT_CONFIGURED' });
    const { filename, contentType } = req.body || {};
    if (!filename || !contentType) return res.status(400).json({ error: 'MISSING_FIELDS' });

    const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
    const key = prefix + Date.now() + '_' + crypto.randomBytes(4).toString('hex') + '_' + safeName;

    const putCmd = new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: contentType,
      ACL: 'public-read' // simple public read for demo (or use CloudFront)
    });
    const url = await getSignedUrl(s3, putCmd, { expiresIn: 60 * 5 }); // 5 minutes

    const publicUrl = `https://${bucket}.s3.${region}.amazonaws.com/${key}`;
    res.json({ url, key, publicUrl });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'S3_ERROR' });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Backend on :${PORT}`);
});

