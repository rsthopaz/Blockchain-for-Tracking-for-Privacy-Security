// MapComponent.tsx
"use client";

import { useState, useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import "leaflet/dist/leaflet.css";
import axios from "axios";
import { ethers } from "ethers";
import CryptoJS from "crypto-js";
import { LatLngLiteral } from "leaflet";
import { useMapEvents } from "react-leaflet";

// Dynamic Leaflet components (client-only)
const MapContainer = dynamic(async () => (await import("react-leaflet")).MapContainer, { ssr: false });
const TileLayer = dynamic(async () => (await import("react-leaflet")).TileLayer, { ssr: false });
const Polygon = dynamic(async () => (await import("react-leaflet")).Polygon, { ssr: false });
const Popup = dynamic(async () => (await import("react-leaflet")).Popup, { ssr: false });
const Polyline = dynamic(async () => (await import("react-leaflet")).Polyline, { ssr: false });
const MapEventsHandler = dynamic(() => import("./MapEventsHandler"), { ssr: false });

interface Area {
  _id?: string;
  name: string;
  coordinates: [number, number][]; // stored final polygon in DB
  startCoords?: [number, number][];
  endCoords?: [number, number][];
  tracking?: [number, number][];
  ownerName?: string;
  owner?: string; // wallet address
  commitment?: string;
  securityLevel?: string;
  revealed?: boolean;
  visible?: boolean;
  popupInfo?: { itemType: string; producer: string };
}

interface MapComponentProps {
  backendUrl: string;
  contract: ethers.Contract | null;
  signer: ethers.Signer | null;
  userAddress: string;
}

export default function MapComponent({ backendUrl, contract, signer, userAddress }: MapComponentProps) {
  // ---------- Hooks (top-level) ----------
  const [coordinates, setCoordinates] = useState<[number, number][]>([]);
  const [secret, setSecret] = useState("");
  const [itemType, setItemType] = useState("");
  const [producer, setProducer] = useState("");
  const [ownerNameInput, setOwnerNameInput] = useState("");
  const [securityLevel, setSecurityLevel] = useState("Medium");

  const [areas, setAreas] = useState<Area[]>([]);
  const [pathPoints, setPathPoints] = useState<[number, number][]>([]); // centroid path for current selected simulation
  const [startCoordsForSim, setStartCoordsForSim] = useState<[number, number][] | null>(null);
  const [endCoordsForSim, setEndCoordsForSim] = useState<[number, number][] | null>(null);
  const [movingPolygon, setMovingPolygon] = useState<[number, number][] | null>(null);
  const [isDrawing, setIsDrawing] = useState(true);
  const [mounted, setMounted] = useState(false);

  // selection / replay states
  const [selectingEnd, setSelectingEnd] = useState(false);
  const [endPoint, setEndPoint] = useState<[number, number] | null>(null);
  const [replayStep, setReplayStep] = useState(0);

  useEffect(() => {
    setMounted(true);
    fetchAreas();
  }, []);

  // ---------- Helpers ----------
  function getOpacity(level: string | undefined) {
    switch (level) {
      case "High": return 1;
      case "Medium": return 0.8;
      case "Low": return 0.5;
      default: return 0.8;
    }
  }

  function centroid(coords: [number, number][]) {
    if (!coords || coords.length === 0) return [0, 0];
    let sumLat = 0, sumLng = 0;
    for (const [lat, lng] of coords) { sumLat += lat; sumLng += lng; }
    return [sumLat / coords.length, sumLng / coords.length] as [number, number];
  }

  // compute replay polygon by interpolating start -> end (vertex-wise)
  const totalReplaySteps = Math.max(pathPoints.length, 2);
  const replayPolygon = useMemo(() => {
    if (!startCoordsForSim || !endCoordsForSim) return null;
    const t = totalReplaySteps <= 1 ? 1 : (replayStep / (totalReplaySteps - 1));
    return startCoordsForSim.map(([lat, lng], idx) => {
      const [endLat, endLng] = endCoordsForSim[idx] || centroid(endCoordsForSim);
      return [lat + (endLat - lat) * t, lng + (endLng - lng) * t] as [number, number];
    });
  }, [startCoordsForSim, endCoordsForSim, replayStep, totalReplaySteps]);

  // ---------- Data fetch ----------
  async function fetchAreas() {
    try {
      const res = await axios.get(`${backendUrl}/areas`);
      const data = Array.isArray(res.data) ? res.data : res.data.areas || res.data;
      const loadedAreas = data.map((a: any) => ({ ...a, visible: !a.revealed }));
      setAreas(loadedAreas);
    } catch (err) {
      console.error("❌ Failed to fetch areas:", err);
    }
  }

  if (!mounted) return <div>🗺️ Loading map...</div>;

  // ---------- Map click selector (component using useMapEvents) ----------
  function MapClickSelector({ onMapClick }: { onMapClick: (latlng: LatLngLiteral) => void }) {
    useMapEvents({
      click(e) {
        onMapClick(e.latlng);
      },
    });
    return null;
  }

  // ---------- Choose endpoint on map ----------
  function onMapClickForEnd(latlng: LatLngLiteral) {
    if (!selectingEnd) return;
    setSelectingEnd(false);

    // base polygon to translate: prefer current drawn, otherwise last area start or coordinates
    const base = (coordinates && coordinates.length > 0)
      ? coordinates
      : (areas.length > 0 ? (areas[areas.length - 1].startCoords || areas[areas.length - 1].coordinates) : null);

    if (!base || base.length === 0) {
      alert("Gambar polygon atau pilih area dulu sebelum memilih titik akhir.");
      return;
    }

    // set start polygon
    const baseCopy = JSON.parse(JSON.stringify(base));
    setStartCoordsForSim(baseCopy);

    // compute centroid shift target (clicked point becomes centroid)
    const targetCentroid: [number, number] = [latlng.lat, latlng.lng];
    setEndPoint(targetCentroid);

    const startCent = centroid(baseCopy);
    const dLat = targetCentroid[0] - startCent[0];
    const dLng = targetCentroid[1] - startCent[1];

    // compute end polygon by translating vertices
    const endCoords = baseCopy.map(([lat, lng]) => [lat + dLat, lng + dLng]) as [number, number][];
    setEndCoordsForSim(endCoords);

    // compute tracking (interpolated centroids)
    const steps = 10;
    const tracking: [number, number][] = [];
    for (let i = 0; i <= steps; i++) {
      const factor = i / steps;
      tracking.push([startCent[0] + dLat * factor, startCent[1] + dLng * factor]);
    }
    setPathPoints(tracking);

    // show a quick preview of end polygon as moving polygon for UX
    setMovingPolygon(endCoords);
    setTimeout(() => setMovingPolygon(null), 800);

    alert("Titik akhir dipilih. Sekarang tekan Commit untuk menyimpan area (endpoint & tracking disimpan ke DB).");
  }

  // ---------- Commit initial (now requires endpoint chosen) ----------
  async function handleSave() {
    if (coordinates.length < 4) return alert("Minimal 4 titik polygon!");
    if (!secret || !contract) return alert("Masukkan secret dan connect wallet!");
    if (!itemType || !producer) return alert("Lengkapi item & producer!");
    if (!ownerNameInput) return alert("Masukkan owner name!");
    if (!startCoordsForSim || !endCoordsForSim || pathPoints.length === 0) {
      return alert("Pilih titik akhir dulu sebelum Commit.");
    }

    try {
      const commitment = ethers.keccak256(ethers.toUtf8Bytes(secret));
      const payload = JSON.stringify({ itemType, producer, ownerName: ownerNameInput });
      const encryptedData = CryptoJS.AES.encrypt(payload, secret).toString();

      // commit to blockchain (ownerName, commitment, encryptedData)
      const tx = await contract.commitArea(ownerNameInput, commitment, encryptedData, { gasLimit: 350000 });
      await tx.wait();

      // store to backend (coordinates = end polygon final stored)
      const areaPayload = {
        name: `Area-${Date.now()}`,
        ownerName: ownerNameInput,
        owner: userAddress,
        coordinates: endCoordsForSim,
        startCoords: startCoordsForSim,
        endCoords: endCoordsForSim,
        tracking: pathPoints,
        securityLevel,
        commitment,
        publishedOnChain: true,
        revealed: false,
        areaIndex: Date.now(),
      };

      const res = await axios.post(`${backendUrl}/areas/store`, areaPayload);
      setAreas((prev) => [...prev, { ...res.data.area, visible: true }]);

      // reset drawing & sim states
      setCoordinates([]);
      setStartCoordsForSim(null);
      setEndCoordsForSim(null);
      setPathPoints([]);
      setEndPoint(null);
      setOwnerNameInput("");
      setSecret("");
      setItemType("");
      setProducer("");

      alert("✅ Area committed on-chain & saved to backend (tracking stored).");
    } catch (err) {
      console.error("❌ Error committing area:", err);
      alert("Gagal commit area. Cek console.");
    }
  }

  // ---------- Reveal + Replay ----------
  // click polygon -> prompt owner+secret -> decrypt chain data -> fetch backend metadata -> show replay
  async function handlePolygonClick(area: Area) {
    // fetch backend metadata first (we need commitment to match with chain)
    try {
      const inputOwner = prompt("Masukkan owner name (case-insensitive):");
      if (!inputOwner) return;
      const backendOwnerName = (area as any).ownerName;
      if (backendOwnerName && inputOwner.trim().toLowerCase() !== backendOwnerName.trim().toLowerCase()) {
        alert("❌ Owner name tidak cocok.");
        return;
      }

      const inputSecret = prompt("Masukkan secret key:");
      if (!inputSecret) return;

      const computedCommit = ethers.keccak256(ethers.toUtf8Bytes(inputSecret));
      const ownerAddr = area.owner || userAddress;
      const count = Number(await contract!.getAreaCount(ownerAddr));

      let foundIndex = -1;
      let foundEncrypted: string | null = null;

      for (let i = 0; i < count; i++) {
        const scArea: any = await contract!.getArea(ownerAddr, i);
        const scOwnerName = scArea[0] ? scArea[0].toString() : "";
        const scCommit = scArea[1] ? scArea[1].toString() : "";
        const scEncrypted = scArea[2] ? scArea[2].toString() : "";

        if (scOwnerName.trim().toLowerCase() === inputOwner.trim().toLowerCase()
            && scCommit.toLowerCase() === computedCommit.toLowerCase()) {
          foundIndex = i;
          foundEncrypted = scEncrypted;
          break;
        }
      }

      if (foundIndex === -1 || !foundEncrypted) {
        alert("❌ Tidak ditemukan area di blockchain dengan owner+secret ini.");
        return;
      }

      // decrypt payload (to show popup info)
      const decrypted = CryptoJS.AES.decrypt(foundEncrypted, inputSecret).toString(CryptoJS.enc.Utf8);
      let info = null;
      try { info = JSON.parse(decrypted); } catch { /* ignore */ }

      // mark revealed locally & show popup info
      setAreas((prev) =>
        prev.map((a) =>
          a._id === area._id
            ? { ...a, revealed: true, visible: false, popupInfo: info ? { itemType: info.itemType, producer: info.producer } : undefined }
            : a
        )
      );

      // fetch metadata from backend by commitment (better: create dedicated endpoint; here we fetch all and match)
      try {
        const res = await axios.get(`${backendUrl}/areas`);
        const meta = (Array.isArray(res.data) ? res.data : res.data.areas || res.data).find((x: any) => (x.commitment || "").toLowerCase() === (area.commitment || "").toLowerCase());

        if (meta) {
          setStartCoordsForSim(meta.startCoords || meta.coordinates);
          setEndCoordsForSim(meta.endCoords || meta.coordinates);
          setPathPoints(meta.tracking || []);
          setReplayStep(0);
        } else {
          console.warn("⚠️ Metadata area tidak ditemukan di backend.");
        }
      } catch (err) {
        console.warn("⚠️ Gagal ambil metadata dari backend:", err);
      }

      // update backend revealed flag (optional)
      try {
        await axios.patch(`${backendUrl}/areas/reveal/${area.commitment}`, { revealed: true, ownerName: inputOwner, requester: userAddress });
      } catch (err) {
        console.warn("⚠️ Gagal update backend revealed flag:", err);
      }
    } catch (err) {
      console.error("❌ Reveal error:", err);
      alert("Gagal reveal area.");
    }
  }

  // ---------- Unreveal ----------
  async function handleUnreveal(area: Area) {
    try {
      if (!area.commitment) return alert("Area tidak valid untuk unreveal");
      await axios.patch(`${backendUrl}/areas/reveal/${area.commitment}`, { revealed: false, requester: userAddress });
      setAreas((prev) =>
        prev.map((a) =>
          a.commitment === area.commitment
            ? { ...a, revealed: false, visible: true, popupInfo: undefined }
            : a
        )
      );
      // clear replay states
      setStartCoordsForSim(null);
      setEndCoordsForSim(null);
      setPathPoints([]);
      setReplayStep(0);
      alert("🙈 Area disembunyikan kembali (unrevealed).");
    } catch (err) {
      console.error("❌ Gagal unreveal:", err);
    }
  }

  // ---------- JSX ----------
  return (
    <div className="space-y-3">
      {/* Form input area */}
      <div className="flex flex-col space-y-2">
        <input className="border p-2 rounded bg-[#1c1c1c] text-white" placeholder="Jenis Barang" value={itemType} onChange={(e) => setItemType(e.target.value)} />
        <input className="border p-2 rounded bg-[#1c1c1c] text-white" placeholder="Produsen" value={producer} onChange={(e) => setProducer(e.target.value)} />
        <input className="border p-2 rounded bg-[#1c1c1c] text-white" placeholder="Owner Name" value={ownerNameInput} onChange={(e) => setOwnerNameInput(e.target.value)} />
        <input className="border p-2 rounded bg-[#1c1c1c] text-white" placeholder="Secret Key" value={secret} onChange={(e) => setSecret(e.target.value)} />
        <select className="border p-2 rounded bg-[#1c1c1c] text-white" value={securityLevel} onChange={(e) => setSecurityLevel(e.target.value)}>
          <option>High</option><option>Medium</option><option>Low</option>
        </select>

        <div className="flex space-x-2 flex-wrap">
          <button className={`px-4 py-2 rounded ${isDrawing ? "bg-blue-600" : "bg-gray-600"} text-white`} onClick={() => setIsDrawing(!isDrawing)}>
            {isDrawing ? "🖋️ Drawing Mode" : "🖐️ View Mode"}
          </button>

          <button className="bg-blue-600 text-white px-4 py-2 rounded" onClick={handleSave}>Commit Area (requires endpoint)</button>

          <button
            className={`px-4 py-2 rounded ${selectingEnd ? "bg-yellow-500" : "bg-gray-600"} text-black`}
            onClick={() => {
              if (coordinates.length === 0 && areas.length === 0) return alert("Gambar polygon atau commit area dulu sebelum memilih titik akhir.");
              setSelectingEnd((s) => !s);
            }}
          >
            {selectingEnd ? "Klik di peta untuk pilih titik akhir..." : "Pilih Titik Akhir"}
          </button>
        </div>
      </div>

      {/* Map */}
      <div className="h-[600px] w-full rounded-xl overflow-hidden border border-gray-700">
        <MapContainer center={[-6.2, 106.8]} zoom={13} scrollWheelZoom style={{ height: "100%", width: "100%" }}>
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          {isDrawing && <MapEventsHandler setCoordinates={setCoordinates} />}

          <MapClickSelector onMapClick={onMapClickForEnd} />

          {/* existing areas from DB */}
          {areas.map((area, idx) => (
            <Polygon
              key={area._id || area.name || idx}
              positions={area.coordinates}
              pathOptions={{
                color: area.visible ? "blue" : "red",
                fillOpacity: area.visible ? getOpacity(area.securityLevel) : 0,
              }}
              eventHandlers={{ click: () => handlePolygonClick(area) }}
            >
              {area.revealed && area.popupInfo && (
                <Popup>
                  <div className="text-black space-y-1">
                    <h3 className="font-bold text-lg">📦 {area.popupInfo.itemType}</h3>
                    <p className="text-sm">🏭 Produsen: {area.popupInfo.producer}</p>
                    <button onClick={() => handleUnreveal(area)} className="mt-2 bg-gray-800 text-white text-sm px-3 py-1 rounded hover:bg-gray-700">🔒 Unreveal Area</button>
                  </div>
                </Popup>
              )}
            </Polygon>
          ))}

          {/* drawn polygon (not yet committed) */}
          {coordinates.length > 0 && isDrawing && <Polygon positions={coordinates} color="orange" />}

          {/* start shadow polygon (when replay loaded) */}
          {startCoordsForSim && <Polygon positions={startCoordsForSim} pathOptions={{ color: "gray", dashArray: "6", fillOpacity: 0.06 }} />}

          {/* replay/interpolated polygon (animated shadow) */}
          {replayPolygon && <Polygon positions={replayPolygon} pathOptions={{ color: "yellow", fillOpacity: 0.25 }} />}

          {/* movement polyline (tracking path) */}
          {pathPoints.length > 1 && <Polyline positions={pathPoints} color="green" />}
        </MapContainer>
      </div>

      {/* replay controls */}
      {pathPoints && pathPoints.length > 0 && (
        <div className="flex items-center space-x-2">
          <button onClick={() => setReplayStep((s) => Math.max(s - 1, 0))} className="px-3 py-1 rounded bg-gray-200">◀</button>
          <input
            type="range"
            min={0}
            max={Math.max(pathPoints.length - 1, 0)}
            value={replayStep}
            onChange={(e) => setReplayStep(Number(e.target.value))}
            className="w-48"
          />
          <button onClick={() => setReplayStep((s) => Math.min(s + 1, Math.max(pathPoints.length - 1, 0)))} className="px-3 py-1 rounded bg-gray-200">▶</button>
          <span className="ml-2 text-sm">Step: {replayStep}/{Math.max(pathPoints.length - 1, 0)}</span>
        </div>
      )}
    </div>
  );
}
