import dotenv from 'dotenv';

dotenv.config();

async function listModels() {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models?key=${process.env.GEMINI_API_KEY}`
  );
  const data = await res.json();

  if (data.error) {
    console.error('API Error:', data.error.message);
    return;
  }

  console.log('\nModels supporting generateContent:\n');
  data.models
    .filter(m => m.supportedGenerationMethods?.includes('generateContent'))
    .forEach(m => console.log(' -', m.name, '|', m.displayName));
}

listModels().catch(console.error);