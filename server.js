import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import dotenv from "dotenv";
import Area from "./models/Area.js";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5001;
const MONGO_URI = process.env.MONGODB_URI;

// ===============================
// 🔗 CONNECT TO MONGODB
// ===============================
mongoose
  .connect(MONGO_URI)
  .then(() => console.log("✅ MongoDB connected"))
  .catch((err) => console.error("❌ MongoDB connection error:", err));

// ===============================
// 🧩 API ROUTES
// ===============================

// 📦 Store area metadata (setelah commit ke blockchain)
app.post("/areas/store", async (req, res) => {
  try {
    const {
       name,
  ownerName,
  owner,
  coordinates,
  startCoords,
  endCoords,
  tracking,
  securityLevel,
  commitment,
  areaIndex,
  publishedOnChain,
  revealed
    } = req.body;

    // Validasi dasar
    if (!coordinates || coordinates.length < 3)
      return res.status(400).json({ error: "Need at least 3 coordinates" });
    if (!commitment || !owner)
      return res.status(400).json({ error: "Missing commitment or owner" });
    if (!ownerName)
      return res.status(400).json({ error: "Missing ownerName" });

    // Pastikan tidak duplikat
    const existing = await Area.findOne({ $or: [{ areaIndex }, { commitment }] });
    if (existing)
      return res.status(400).json({ error: "Area already exists" });

    const area = new Area({
      name,
  ownerName,
  owner,
  coordinates,
  startCoords: startCoords || [],
  endCoords: endCoords || coordinates,  // fallback
  tracking: tracking || [],              // NEW ✔
  securityLevel,
  commitment,
  areaIndex,
  publishedOnChain,
  revealed,
    });

    await area.save();

    console.log(`🆕 Area stored: ${name} (owner: ${owner}, ownerName: ${ownerName})`);

    res.json({ success: true, area });
  } catch (err) {
    console.error("❌ Error saving area:", err);
    res.status(500).json({ error: err.message });
  }
});

// 🔓 Update status reveal
// Now validates ownerName; optional 'requester' (wallet) can be provided to ensure caller is owner wallet
app.patch("/areas/reveal/:commitment", async (req, res) => {
  try {
    let { commitment } = req.params;
    const { revealed, ownerName, requester } = req.body;
    commitment = commitment.trim().toLowerCase();

    console.log("🟡 Incoming reveal update for:", commitment, { ownerName, requester });

    const area = await Area.findOneAndUpdate(
    { commitment: req.params.commitment },
    { revealed, ownerName },
    { new: true }
  );

    if (!area) {
      console.log("❌ Area not found for commitment:", commitment);
      return res.status(404).json({ error: "Area not found" });
    }

    // validate ownerName if provided
    if (ownerName && area.ownerName.toLowerCase() !== ownerName.trim().toLowerCase()) {
      console.log("❌ Owner name mismatch", area.ownerName, ownerName);
      return res.status(403).json({ error: "Owner name mismatch" });
    }

    // optional: validate requester wallet (if provided)
    if (requester && area.owner.toLowerCase() !== requester.trim().toLowerCase()) {
      console.log("❌ Requester wallet is not the stored owner wallet");
      return res.status(403).json({ error: "Requester wallet mismatch" });
    }

    area.revealed = revealed;
    await area.save();

    console.log(`🔄 Area "${area.name}" updated: revealed=${revealed}`);
    res.json({ success: true, area });
  } catch (err) {
    console.error("❌ Error updating reveal:", err);
    res.status(500).json({ error: err.message });
  }
});

// 🧾 Ambil semua area
app.get("/areas", async (req, res) => {
  try {
    const areas = await Area.find().sort({ createdAt: -1 });
    res.json(areas);
  } catch (err) {
    console.error("❌ Error fetching areas:", err);
    res.status(500).json({ error: err.message });
  }
});

// 🧭 Ambil area milik wallet tertentu
app.get("/areas/owner/:wallet", async (req, res) => {
  try {
    const { wallet } = req.params;
    const areas = await Area.find({ owner: wallet }).sort({ createdAt: -1 });
    res.json(areas);
  } catch (err) {
    console.error("❌ Error fetching areas by owner:", err);
    res.status(500).json({ error: err.message });
  }
});

app.post("/areas/simulateMovement/:commitment", async (req, res) => {
  try {
    const { commitment } = req.params;
    const { path, finalCommitment } = req.body;

    const area = await Area.findOne({ commitment });
    if (!area) return res.status(404).json({ error: "Area not found" });

    area.movementHistory = path.map((coords, i) => ({
      step: i + 1,
      from: i === 0 ? area.coordinates : path[i - 1],
      to: coords,
      timestamp: new Date(),
    }));
    area.finalCommitment = finalCommitment;
    await area.save();

    res.json({ success: true, area });
  } catch (err) {
    console.error("❌ Error saving simulation:", err);
    res.status(500).json({ error: err.message });
  }
});


// ===============================
// 🚀 START SERVER
// ===============================
app.listen(PORT, () => {
  console.log(`🚀 Backend running on http://localhost:${PORT}`);
});
