import "dotenv/config";
import app from "./src/app.js";

const PORT = Number(process.env.PORT) || 5000;
const HOST = process.env.HOST || "127.0.0.1";

app.listen(PORT, HOST, () => {
  console.log(`HL AI Backend running at http://${HOST}:${PORT}`);
  console.log(`Health API: http://${HOST}:${PORT}/api/health`);
});
