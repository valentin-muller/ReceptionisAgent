import express, { Request, Response } from 'express';
import multer from 'multer';
import cors from 'cors';
import dotenv from 'dotenv';
import fetch from 'node-fetch';
import FormData from 'form-data';
import path from 'path';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// Types
type AvailabilityOffer = {
  roomName: string;
  rateName: string;
  totalPrice: number;
  currency: string;
};

type AvailabilityResult = {
  available: boolean;
  offers: AvailabilityOffer[];
};

type ParsedRequest = {
  checkIn: string;
  checkOut: string;
  adults: number;
} | null;

// ElevenLabs STT Helper
async function transcribeWithElevenLabs(buffer: Buffer): Promise<string> {
  try {
    const formData = new FormData();
    formData.append('audio', buffer, {
      filename: 'audio.webm',
      contentType: 'audio/webm'
    });
    formData.append('model_id', 'eleven_multilingual_v2');

    const response = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
      method: 'POST',
      headers: {
        'xi-api-key': process.env.ELEVENLABS_API_KEY || ''
      },
      body: formData
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('ElevenLabs STT error:', response.status, errorText);
      throw new Error(`STT request failed: ${response.status}`);
    }

    const result = await response.json() as { text: string };
    console.log('Transcribed text:', result.text);
    return result.text;
  } catch (error) {
    console.error('Error in transcribeWithElevenLabs:', error);
    throw error;
  }
}

// ElevenLabs TTS Helper
async function synthesizeWithElevenLabs(text: string): Promise<Buffer> {
  try {
    const voiceId = process.env.ELEVENLABS_VOICE_ID || '';

    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
      {
        method: 'POST',
        headers: {
          'xi-api-key': process.env.ELEVENLABS_API_KEY || '',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          text,
          model_id: 'eleven_multilingual_v2',
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75
          }
        })
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('ElevenLabs TTS error:', response.status, errorText);
      throw new Error(`TTS request failed: ${response.status}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
  } catch (error) {
    console.error('Error in synthesizeWithElevenLabs:', error);
    throw error;
  }
}

// Parse request from user text
function parseRequest(text: string): ParsedRequest {
  // Pattern: "availability from YYYY-MM-DD to YYYY-MM-DD for N people"
  const pattern = /from\s+(\d{4}[-\s]?\d{2}[-\s]?\d{2})\s+to\s+(\d{4}[-\s]?\d{2}[-\s]?\d{2})\s+for\s+(\d+)/i;
  const match = text.match(pattern);

  if (!match) {
    return null;
  }

  // Normalize dates (remove spaces, ensure dashes)
  const checkIn = match[1].replace(/\s/g, '-').replace(/--/g, '-');
  const checkOut = match[2].replace(/\s/g, '-').replace(/--/g, '-');
  const adults = parseInt(match[3], 10);

  return { checkIn, checkOut, adults };
}

// Mock Sabee availability layer
function getMockAvailability({
  checkIn,
  checkOut,
  adults
}: {
  checkIn: string;
  checkOut: string;
  adults: number;
}): AvailabilityResult {
  console.log(`Checking availability: ${checkIn} to ${checkOut} for ${adults} guests`);

  if (adults > 4) {
    return { available: false, offers: [] };
  }

  return {
    available: true,
    offers: [
      {
        roomName: 'Standard Double Room',
        rateName: 'Flexible',
        totalPrice: 220,
        currency: 'EUR'
      },
      {
        roomName: 'Superior Double with Balcony',
        rateName: 'Non-refundable',
        totalPrice: 260,
        currency: 'EUR'
      }
    ]
  };
}

// Build reply text from availability result
function buildReplyText(
  req: { checkIn: string; checkOut: string; adults: number },
  availability: AvailabilityResult
): string {
  const { checkIn, checkOut, adults } = req;

  if (!availability.available || availability.offers.length === 0) {
    return `Unfortunately we do not have availability from ${checkIn} to ${checkOut} for ${adults} people.`;
  }

  const first = availability.offers[0];
  const second = availability.offers[1];

  if (!second) {
    return `We have a ${first.roomName} from ${checkIn} to ${checkOut} for ${adults} guests, total price ${first.totalPrice} ${first.currency}.`;
  }

  return `We have a ${first.roomName} for ${first.totalPrice} ${first.currency}, and a ${second.roomName} for ${second.totalPrice} ${second.currency}, for your stay from ${checkIn} to ${checkOut} for ${adults} guests.`;
}

// Main API endpoint
app.post('/api/ask', upload.single('audio'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No audio file provided' });
    }

    console.log('Received audio file:', req.file.size, 'bytes');

    // Step 1: Transcribe audio
    let transcribedText: string;
    try {
      transcribedText = await transcribeWithElevenLabs(req.file.buffer);
    } catch (error) {
      console.error('Transcription failed:', error);
      const errorAudio = await synthesizeWithElevenLabs(
        'Sorry, I had trouble understanding your audio. Please try again.'
      );
      res.set('Content-Type', 'audio/mpeg');
      return res.send(errorAudio);
    }

    // Step 2: Parse the request
    const parsedRequest = parseRequest(transcribedText);

    let replyText: string;

    if (!parsedRequest) {
      // Could not parse the request
      replyText =
        "Sorry, I didn't understand. Please say for example: availability from 2025 dash 11 dash 20 to 2025 dash 11 dash 22 for 2 people.";
    } else {
      // Step 3: Get mock availability
      const availability = getMockAvailability(parsedRequest);

      // Step 4: Build reply text
      replyText = buildReplyText(parsedRequest, availability);
    }

    console.log('Reply text:', replyText);

    // Step 5: Synthesize reply
    let replyAudio: Buffer;
    try {
      replyAudio = await synthesizeWithElevenLabs(replyText);
    } catch (error) {
      console.error('TTS failed:', error);
      const fallbackAudio = await synthesizeWithElevenLabs(
        'Something went wrong on my side, please try again.'
      );
      res.set('Content-Type', 'audio/mpeg');
      return res.send(fallbackAudio);
    }

    // Step 6: Send audio response
    res.set('Content-Type', 'audio/mpeg');
    res.send(replyAudio);
  } catch (error) {
    console.error('Unexpected error in /api/ask:', error);

    try {
      const errorAudio = await synthesizeWithElevenLabs(
        'Something went wrong on my side, please try again.'
      );
      res.set('Content-Type', 'audio/mpeg');
      res.send(errorAudio);
    } catch (ttsError) {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// Health check endpoint
app.get('/api/health', (req: Request, res: Response) => {
  res.json({ status: 'ok' });
});

// Start server
app.listen(PORT, () => {
  console.log(`\n🎙️  Voice Hotel Booking Assistant`);
  console.log(`🚀 Server running at http://localhost:${PORT}`);
  console.log(`📝 Open http://localhost:${PORT} in your browser to test\n`);
});
