import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

dotenv.config();

const app = express();
const port = Number(process.env.PORT) || 4000;

app.use(cors());
app.use(express.json());

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceRoleKey) {
  throw new Error(
    "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in backend .env"
  );
}

const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey);

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    message: "Backend is running",
  });
});

app.post("/api/getUploadUrl", async (req, res) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith("Bearer ")) {
      return res.status(401).json({
        error: "Missing authorization token.",
      });
    }

    const accessToken = authHeader.replace("Bearer ", "");

    const {
      data: { user },
      error: userError,
    } = await supabaseAdmin.auth.getUser(accessToken);

    if (userError || !user) {
      return res.status(401).json({
        error: "Invalid user token.",
      });
    }

    const { sessionId } = req.body as { sessionId?: string };

    if (!sessionId) {
      return res.status(400).json({
        error: "Missing sessionId.",
      });
    }

    const videoPath = `${user.id}/pose-session-${sessionId}.webm`;

    const { data, error } = await supabaseAdmin.storage
      .from("videos")
      .createSignedUploadUrl(videoPath);

    if (error) {
      return res.status(500).json({
        error: error.message,
      });
    }

    return res.json({
      path: videoPath,
      signedUrl: data.signedUrl,
      token: data.token,
    });
  } catch (err) {
    console.error(err);

    return res.status(500).json({
      error: "Failed to create upload URL.",
    });
  }
});

app.listen(port, () => {
  console.log(`Backend server running on http://localhost:${port}`);
});