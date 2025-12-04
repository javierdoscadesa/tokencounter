import 'dotenv/config';
import Anthropic from '@anthropic-ai/sdk';
import express from 'express';
import multer from 'multer';
import pdfParse from 'pdf-parse';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { readFileSync } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const upload = multer({ storage: multer.memoryStorage() });

const client = new Anthropic();

app.use(express.json({ limit: '50mb' }));
app.use(express.static(join(__dirname, 'public')));

// Count tokens from text
app.post('/api/count-tokens', async (req, res) => {
  try {
    const { text, model } = req.body;

    if (!text || text.trim() === '') {
      return res.status(400).json({ error: 'No text provided' });
    }

    const response = await client.messages.countTokens({
      model: model || 'claude-opus-4-5-20251101',
      messages: [{
        role: 'user',
        content: text
      }]
    });

    res.json({ input_tokens: response.input_tokens });
  } catch (error) {
    console.error('Error counting tokens:', error);
    res.status(500).json({ error: error.message });
  }
});

// Count tokens from file upload
app.post('/api/count-tokens-file', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const model = req.body.model || 'claude-opus-4-5-20251101';
    let text = '';
    let isPdf = false;

    // Handle different file types
    if (req.file.mimetype === 'application/pdf') {
      isPdf = true;
      // For PDFs, we'll send the base64 directly to the API
      const pdfBase64 = req.file.buffer.toString('base64');

      const response = await client.messages.countTokens({
        model: model,
        messages: [{
          role: 'user',
          content: [
            {
              type: 'document',
              source: {
                type: 'base64',
                media_type: 'application/pdf',
                data: pdfBase64
              }
            },
            {
              type: 'text',
              text: 'Count tokens in this document.'
            }
          ]
        }]
      });

      return res.json({ input_tokens: response.input_tokens, fileType: 'pdf' });
    } else {
      // For text files (txt, md, etc.)
      text = req.file.buffer.toString('utf-8');
    }

    if (!text || text.trim() === '') {
      return res.status(400).json({ error: 'File is empty' });
    }

    const response = await client.messages.countTokens({
      model: model,
      messages: [{
        role: 'user',
        content: text
      }]
    });

    res.json({ input_tokens: response.input_tokens, fileType: 'text' });
  } catch (error) {
    console.error('Error counting tokens:', error);
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Token Counter running at http://localhost:${PORT}`);
});
