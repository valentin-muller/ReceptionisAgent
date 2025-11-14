# Voice Hotel Booking Assistant

A minimal working prototype of a voice-based hotel booking assistant using ElevenLabs for audio processing and mocked SabeeApp data.

## Features

- Voice input through browser microphone
- Speech-to-Text using ElevenLabs API
- Natural language parsing for hotel booking requests
- Mock hotel availability system (Sabee integration placeholder)
- Text-to-Speech responses using ElevenLabs API
- Real-time audio playback in browser

## Technology Stack

- **Backend**: Node.js + TypeScript + Express
- **Frontend**: Plain HTML + JavaScript
- **Audio Processing**: ElevenLabs API (STT & TTS)
- **File Upload**: Multer

## Prerequisites

- Node.js (v18 or higher recommended)
- npm or yarn
- ElevenLabs API account with API key
- A microphone-enabled browser

## Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Create a `.env` file in the project root:

```bash
cp .env.example .env
```

Edit `.env` and add your ElevenLabs credentials:

```env
ELEVENLABS_API_KEY=your_api_key_here
ELEVENLABS_VOICE_ID=your_voice_id_here
PORT=4000
```

**How to get your ElevenLabs credentials:**
1. Sign up at [ElevenLabs](https://elevenlabs.io/)
2. Get your API key from the profile/API section
3. Choose a voice and copy its Voice ID

### 3. Run the Development Server

```bash
npm run dev
```

The server will start at `http://localhost:4000`

## Usage

1. Open `http://localhost:4000` in your browser
2. Allow microphone permissions when prompted
3. Hold down the "Hold to Talk" button
4. Say your booking request, for example:
   - "availability from 2025-11-20 to 2025-11-22 for 2 people"
   - "availability from 2025-12-15 to 2025-12-18 for 3 people"
5. Release the button
6. Wait for the AI assistant to process and respond with available options

## API Endpoints

### POST `/api/ask`
Main voice interaction endpoint.

**Request:**
- Content-Type: `multipart/form-data`
- Field: `audio` (WebM audio file)

**Response:**
- Content-Type: `audio/mpeg`
- Body: MP3 audio file with spoken response

### GET `/api/health`
Health check endpoint.

**Response:**
```json
{
  "status": "ok"
}
```

## Project Structure

```
.
├── src/
│   └── server.ts          # Main server with all logic
├── public/
│   └── index.html         # Frontend UI
├── package.json           # Dependencies
├── tsconfig.json          # TypeScript config
├── nodemon.json           # Nodemon config
├── .env.example           # Environment template
└── README.md              # This file
```

## How It Works

1. **Voice Input**: User holds button and speaks into microphone
2. **Recording**: Browser's MediaRecorder captures audio as WebM
3. **Upload**: Audio sent to `/api/ask` endpoint via FormData
4. **STT**: Backend sends audio to ElevenLabs Speech-to-Text API
5. **Parsing**: Text parsed to extract check-in, check-out, and guest count
6. **Mock Query**: Mock Sabee layer returns hardcoded availability
7. **Reply Generation**: Natural language response generated
8. **TTS**: Response text sent to ElevenLabs Text-to-Speech API
9. **Playback**: Audio response sent back and played in browser

## Mock Sabee Layer

The current implementation uses a mock function `getMockAvailability()` that returns hardcoded data:

```typescript
{
  available: true,
  offers: [
    {
      roomName: "Standard Double Room",
      rateName: "Flexible",
      totalPrice: 220,
      currency: "EUR"
    },
    {
      roomName: "Superior Double with Balcony",
      rateName: "Non-refundable",
      totalPrice: 260,
      currency: "EUR"
    }
  ]
}
```

To integrate real Sabee API:
1. Add Sabee API credentials to `.env`
2. Replace `getMockAvailability()` with actual API calls
3. Map Sabee response format to `AvailabilityResult` type

## Supported Request Format

The parser currently supports this format:

```
availability from YYYY-MM-DD to YYYY-MM-DD for N people
```

Examples:
- "availability from 2025-11-20 to 2025-11-22 for 2 people"
- "availability from 2025 dash 12 dash 15 to 2025 dash 12 dash 18 for 3 people"

The parser is flexible with date formatting (dashes or spaces).

## Error Handling

The system handles errors gracefully:

- **Transcription errors**: "Sorry, I had trouble understanding your audio."
- **Parsing errors**: "Sorry, I didn't understand. Please say for example..."
- **TTS errors**: "Something went wrong on my side, please try again."
- **Microphone access denied**: UI shows error message

## Development

### Build for Production

```bash
npm run build
npm start
```

### Project Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Compile TypeScript to JavaScript
- `npm start` - Run production build

## Future Enhancements

- [ ] Integrate real SabeeApp API
- [ ] Support more natural language patterns
- [ ] Add booking confirmation flow
- [ ] Store conversation history
- [ ] Support multiple languages
- [ ] Add authentication
- [ ] Improve date parsing (relative dates, "next week", etc.)
- [ ] Add visual feedback for available rooms
- [ ] Implement actual booking creation

## Troubleshooting

**Microphone not working:**
- Ensure browser has microphone permissions
- Use HTTPS in production (required for getUserMedia)
- Check browser console for errors

**ElevenLabs API errors:**
- Verify API key is correct in `.env`
- Check API quota/credits
- Ensure voice ID is valid

**Audio not playing:**
- Check browser audio is not muted
- Verify response content-type is `audio/mpeg`
- Check browser console for playback errors

## License

ISC
