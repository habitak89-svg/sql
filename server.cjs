var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// server.ts
var import_express = __toESM(require("express"), 1);
var import_path = __toESM(require("path"), 1);
var import_vite = require("vite");
var import_genai = require("@google/genai");
var import_dotenv = __toESM(require("dotenv"), 1);
import_dotenv.default.config();
var app = (0, import_express.default)();
var PORT = 3e3;
app.use(import_express.default.json({ limit: "50mb" }));
var apiKey = process.env.GEMINI_API_KEY;
var ai = null;
if (apiKey) {
  ai = new import_genai.GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
}
async function generateQuestionsWithRetry(aiClient, prompt) {
  const models = [
    "gemini-2.5-flash",
    "gemini-2.0-flash",
    "gemini-3.5-flash",
    "gemini-1.5-flash"
  ];
  let lastError = null;
  for (const model of models) {
    const maxAttempts = 2;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        console.log(`[Gemini Request] Trying model: ${model} (Attempt ${attempt}/${maxAttempts})`);
        const response = await aiClient.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction: "\u0623\u0646\u062A \u062E\u0628\u064A\u0631 \u0641\u064A \u0635\u064A\u0627\u063A\u0629 \u0627\u0644\u0627\u062E\u062A\u0628\u0627\u0631\u0627\u062A \u0627\u0644\u0623\u0643\u0627\u062F\u064A\u0645\u064A\u0629 \u0648\u0635\u0646\u0627\u0639\u0629 \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0648\u062A\u062C\u064A\u0628 \u062F\u0648\u0645\u0627\u064B \u0628\u0635\u064A\u063A\u0629 JSON \u0645\u062A\u0648\u0627\u0641\u0642\u0629 \u0645\u0639 \u0627\u0644\u0645\u062E\u0637\u0637 \u0627\u0644\u0645\u0631\u0641\u0642.",
            responseMimeType: "application/json",
            responseSchema: {
              type: import_genai.Type.ARRAY,
              items: {
                type: import_genai.Type.OBJECT,
                properties: {
                  questionText: {
                    type: import_genai.Type.STRING,
                    description: "\u0646\u0635 \u0627\u0644\u0633\u0624\u0627\u0644 \u0628\u0627\u0644\u0644\u063A\u0629 \u0627\u0644\u0639\u0631\u0628\u064A\u0629"
                  },
                  options: {
                    type: import_genai.Type.ARRAY,
                    items: { type: import_genai.Type.STRING },
                    description: "\u0645\u0635\u0641\u0648\u0641\u0629 \u062A\u062D\u062A\u0648\u064A \u0639\u0644\u0649 4 \u062E\u064A\u0627\u0631\u0627\u062A \u0645\u062E\u062A\u0644\u0641\u0629 \u062A\u0645\u0627\u0645\u0627\u064B"
                  },
                  correctAnswerIndex: {
                    type: import_genai.Type.INTEGER,
                    description: "\u0645\u0624\u0634\u0631 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u062D\u064A\u062D\u0629 (\u0631\u0642\u0645 \u0635\u062D\u064A\u062D \u0645\u0646 0 \u0625\u0644\u0649 3 \u064A\u0645\u062B\u0644 \u062A\u0631\u062A\u064A\u0628 \u0627\u0644\u062E\u064A\u0627\u0631 \u0627\u0644\u0635\u062D\u064A\u062D)"
                  }
                },
                required: ["questionText", "options", "correctAnswerIndex"]
              }
            }
          }
        });
        console.log(`[Gemini Request] Success with model: ${model}`);
        return response;
      } catch (err) {
        lastError = err;
        console.error(`[Gemini Request Failed] Model ${model} (Attempt ${attempt}/${maxAttempts}) failed:`, err);
        const isTransient = err.status === 503 || err.code === 503 || err.message && (err.message.includes("503") || err.message.includes("temporary") || err.message.includes("high demand") || err.message.includes("UNAVAILABLE"));
        if (isTransient && attempt < maxAttempts) {
          const delay = attempt * 1e3 + Math.random() * 300;
          console.warn(`Transient error on ${model}, retrying in ${Math.round(delay)}ms...`);
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
        console.warn(`Moving to next model due to failure on ${model}`);
        break;
      }
    }
  }
  throw lastError || new Error("All Gemini models failed to respond.");
}
app.post("/api/generate-questions", async (req, res) => {
  try {
    const { text, count, difficulty } = req.body;
    if (!text || typeof text !== "string") {
      return res.status(400).json({ error: "\u0627\u0644\u0646\u0635 \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D \u0623\u0648 \u0645\u0641\u0642\u0648\u062F." });
    }
    if (!ai) {
      return res.status(500).json({
        error: "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0639\u062B\u0648\u0631 \u0639\u0644\u0649 \u0645\u0641\u062A\u0627\u062D API \u0627\u0644\u062E\u0627\u0635 \u0628\u0640 Gemini. \u064A\u0631\u062C\u0649 \u062A\u0647\u064A\u0626\u062A\u0647 \u0641\u064A \u0644\u0648\u062D\u0629 Secrets."
      });
    }
    const questionCount = Math.min(Math.max(Number(count) || 5, 1), 30);
    const diffLevel = difficulty || "\u0645\u062A\u0648\u0633\u0637";
    const prompt = `\u0623\u0646\u062A \u0645\u0639\u0644\u0645 \u062E\u0628\u064A\u0631 \u0648\u0635\u0627\u0646\u0639 \u0623\u0633\u0626\u0644\u0629 \u0645\u062D\u062A\u0631\u0641.
\u0642\u0645 \u0628\u062A\u062D\u0644\u064A\u0644 \u0627\u0644\u0646\u0635 \u0627\u0644\u062A\u0627\u0644\u064A \u0648\u0627\u0633\u062A\u062E\u0631\u0627\u062C \u0623\u0647\u0645 \u0627\u0644\u0645\u0641\u0627\u0647\u064A\u0645 \u0644\u062A\u0648\u0644\u064A\u062F \u0628\u0627\u0644\u0636\u0628\u0637 ${questionCount} \u0623\u0633\u0626\u0644\u0629 \u0627\u062E\u062A\u064A\u0627\u0631 \u0645\u0646 \u0645\u062A\u0639\u062F\u062F (MCQ) \u0630\u0627\u062A \u062C\u0648\u062F\u0629 \u0639\u0627\u0644\u064A\u0629 \u0628\u0627\u0644\u0644\u063A\u0629 \u0627\u0644\u0639\u0631\u0628\u064A\u0629 \u0648\u0628\u0645\u0633\u062A\u0648\u0649 \u0635\u0639\u0648\u0628\u0629 "${diffLevel}".

\u0643\u0644 \u0633\u0624\u0627\u0644 \u064A\u062C\u0628 \u0623\u0646 \u064A\u0644\u062A\u0632\u0645 \u0628\u0627\u0644\u0634\u0631\u0648\u0637 \u0627\u0644\u062A\u0627\u0644\u064A\u0629:
1. \u0646\u0635 \u0627\u0644\u0633\u0624\u0627\u0644 (questionText) \u0648\u0627\u0636\u062D \u064A\u0639\u0628\u0631 \u0639\u0646 \u0645\u0639\u0644\u0648\u0645\u0629 \u0623\u0633\u0627\u0633\u064A\u0629 \u0641\u064A \u0627\u0644\u0646\u0635.
2. \u0623\u0631\u0628\u0639\u0629 \u062E\u064A\u0627\u0631\u0627\u062A (options) \u0641\u0631\u064A\u062F\u0629 \u0648\u0645\u062D\u0643\u0645\u0629\u060C \u0628\u062D\u064A\u062B \u064A\u0643\u0648\u0646 \u062E\u064A\u0627\u0631 \u0648\u0627\u062D\u062F \u0641\u0642\u0637 \u0647\u0648 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u062D\u064A\u062D\u0629 \u062A\u0645\u0627\u0645\u0627\u064B\u060C \u0648\u0627\u0644\u062B\u0644\u0627\u062B\u0629 \u0627\u0644\u0623\u062E\u0631\u0649 \u062E\u0627\u0637\u0626\u0629 \u0644\u0643\u0646\u0647\u0627 \u0645\u0634\u062A\u062A\u0627\u062A \u0630\u0643\u064A\u0629.
3. \u0645\u0624\u0634\u0631 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u062D\u064A\u062D\u0629 (correctAnswerIndex) \u0647\u0648 \u0631\u0642\u0645 \u064A\u0645\u062B\u0644 \u0645\u0648\u0642\u0639 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u062D\u064A\u062D\u0629 \u0641\u064A \u0645\u0635\u0641\u0648\u0641\u0629 \u0627\u0644\u062E\u064A\u0627\u0631\u0627\u062A \u0627\u0644\u062E\u064A\u0627\u0631\u0627\u062A (\u062D\u064A\u062B 0 \u0647\u0648 \u0627\u0644\u062E\u064A\u0627\u0631 \u0627\u0644\u0623\u0648\u0644\u060C 1 \u0627\u0644\u062B\u0627\u0646\u064A\u060C 2 \u0627\u0644\u062B\u0627\u0644\u062B\u060C 3 \u0627\u0644\u0631\u0627\u0628\u0639).

\u0627\u0644\u0646\u0635 \u0627\u0644\u0645\u0631\u0627\u062F \u062A\u062D\u0644\u064A\u0644 \u0648\u062A\u0648\u0644\u064A\u062F \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0645\u0646\u0647:
"${text}"`;
    const response = await generateQuestionsWithRetry(ai, prompt);
    const textOutput = response.text;
    if (!textOutput) {
      return res.status(500).json({ error: "\u0641\u0634\u0644 \u0646\u0638\u0627\u0645 \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A \u0641\u064A \u0625\u0631\u062C\u0627\u0639 \u0627\u0633\u062A\u062C\u0627\u0628\u0629 \u0646\u0635\u064A\u0629." });
    }
    const questions = JSON.parse(textOutput.trim());
    return res.json({ success: true, questions });
  } catch (error) {
    console.error("Gemini Generation Error:", error);
    return res.status(500).json({
      error: error.message || "\u062D\u062F\u062B \u062E\u0637\u0623 \u063A\u064A\u0631 \u0645\u062A\u0648\u0642\u0639 \u0623\u062B\u0646\u0627\u0621 \u062A\u0648\u0644\u064A\u062F \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0628\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A."
    });
  }
});
async function setupVite() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await (0, import_vite.createServer)({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = import_path.default.join(process.cwd(), "dist");
    app.use(import_express.default.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(import_path.default.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[PDF Exam Builder] Server running on http://0.0.0.0:${PORT}`);
  });
}
setupVite();
//# sourceMappingURL=server.cjs.map
