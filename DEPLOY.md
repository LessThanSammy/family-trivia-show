# Deploying `family-trivia-show` to the Cloud

Because `family-trivia-show` runs as a single Node.js + Socket.IO server serving both the React app and real-time WebSockets, deployment takes ~3 minutes.

---

## Option 1 (Recommended): Render.com (Free Tier, Zero Credit Card)

1. Push this repo to GitHub (`family-trivia-show`).
2. Go to [render.com](https://render.com) → **New +** → **Blueprint** → select your `family-trivia-show` repo.
3. Render automatically reads `render.yaml` and prompts you for environment variables:
   - **`HOST_PIN`**: Pick Stella's secret 4-digit Host PIN (e.g. `2026`).
   - **`GEMINI_API_KEY`**: Paste your Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey) to enable live AI Fact-Checking.
   - **`ALLOWED_IPS`** *(optional)*: Leave blank so family can join from cellular phones, OR enter your home public IP to restrict access to your home network.
4. Click **Apply** — in ~2 minutes you'll have a live HTTPS URL (e.g. `https://family-trivia-show.onrender.com`).

### Game Night Checklist
1. Open `https://your-app.onrender.com/host` on Stella's laptop and enter her **Host PIN**.
2. Click **Open TV Screen** and cast that tab to the living room TV (Chromecast / AirPlay / HDMI).
3. Family scans the QR code on the TV with their phones — no accounts or Wi-Fi password needed!
4. Once all teams are in, click **🔒 Lock Room** on the Host screen.

---

## Option 2: Run Locally on Your MacBook

```bash
cp .env.example .env
# Edit .env to add GEMINI_API_KEY if desired
pnpm install
pnpm dev
```

Open `http://localhost:5173/sim` for the Multi-Screen Simulator!
