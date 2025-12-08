// models/Area.js
import mongoose from "mongoose";

const AreaSchema = new mongoose.Schema({
  name: { type: String, required: true },

  ownerName: { type: String, required: true },
  owner: { type: String, required: true },

  coordinates: { type: [[Number]], required: true }, // final polygon
  startCoords: { type: [[Number]], default: [] },    // polygon awal before final commit
  endCoords: { type: [[Number]], default: [] },      // polygon final (after shift)
  tracking: { type: [[Number]], default: [] },       // centroid path

  securityLevel: {
    type: String,
    enum: ["Low", "Medium", "High"],
    default: "Medium",
  },

  commitment: { type: String, required: true },
  publishedOnChain: { type: Boolean, default: false },
  revealed: { type: Boolean, default: false },

  areaIndex: { type: Number, required: true },

  createdAt: { type: Date, default: Date.now },
});

export default mongoose.models.Area || mongoose.model("Area", AreaSchema);
