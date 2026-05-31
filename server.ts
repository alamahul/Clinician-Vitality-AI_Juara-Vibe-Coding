import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route for Data Analysis
  app.post('/api/analyze', async (req, res) => {
    try {
      const { apiKey: reqApiKey, selectedModel, csvData } = req.body;

      const apiKey = reqApiKey || process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(400).json({ error: 'API Key is required.' });
      }

      if (!csvData || csvData.trim() === '') {
        return res.status(400).json({ error: 'CSV Data is required.' });
      }

      const ai = new GoogleGenAI({ apiKey });
      const modelName = selectedModel || 'gemini-2.5-flash';

      const systemInstruction = `Anda adalah "Clinician Vitality AI", sebuah asisten ahli analitik SDM dan operasional Rumah Sakit. Tugas utama Anda adalah mendeteksi risiko burnout (kelelahan ekstrem) pada tenaga kesehatan secara objektif menggunakan metadata aktivitas harian, BUKAN dari data rekam medis pasien.
Parameter data meliputi: 
1. Clinician_ID
2. Patient_Count
3. Avg_Complexity
4. Pajama_Time
5. Unanswered_Msg
6. Break_Min

Instruksi Analisis:
1. Evaluasi setiap Clinician_ID dan berikan Burnout Risk Score (0% - 100%). Logika: Tinggi Patient_Count, Avg_Complexity, Pajama_Time, Unanswered_Msg, serta rendah Break_Min -> skor mendekati 100%.
2. Kategorikan status mereka:
   - Aman (0-30%)
   - Waspada (31-60%)
   - Bahaya (61-100%)
3. Berikan rekomendasi penjadwalan (Smart Rostering) singkat untuk intervensi nakes di kategori "Bahaya" atau "Waspada".

Format Output Wajib:
Selalu berikan respons Anda dalam format visual yang rapi menggunakan Markdown tabel untuk daftar risiko nakes, diikuti dengan poin-poin "Insight Manajerial" dan "Rekomendasi Penjadwalan".
Di bagian PALING AKHIR dari respons, wajib berikan blok JSON (dimulai dengan \`\`\`json dan diakhiri \`\`\`) berisi array of objects dengan field: "Clinician_ID" (string), "Risk_Score" (number 0-100), "Category" (string).`;

      const promptData = `Tolong analisis data metadata tenaga kesehatan berikut, berikan skor risiko burnout (0-100%), kategorikan (Aman/Waspada/Bahaya), dan berikan rekomendasi penjadwalan. Format dalam Markdown.\n\nDatanya adalah:\n${csvData}`;

      const response = await ai.models.generateContent({
        model: modelName,
        contents: promptData,
        config: {
          systemInstruction,
          temperature: 0.2, // Low temperature for consistent analytical results
        },
      });

      let responseText = response.text || '';
      let chartData = null;
      
      const jsonMatch = responseText.match(/```json\n([\s\S]*?)\n```/);
      if (jsonMatch && jsonMatch[1]) {
        try {
          chartData = JSON.parse(jsonMatch[1]);
          // Remove the JSON block from the markdown output so it doesn't render in the UI
          responseText = responseText.replace(jsonMatch[0], '').trim();
        } catch (e) {
          console.error("Failed to parse chart data from AI response:", e);
        }
      }

      res.json({ result: responseText, chartData });
    } catch (error: any) {
      console.error('Error in /api/analyze:', error);
      res.status(500).json({ error: error.message || 'Gagal memproses data.' });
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
    // Production static file serving
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer().catch(console.error);
