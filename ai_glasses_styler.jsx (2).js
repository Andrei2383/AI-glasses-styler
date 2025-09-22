import React, { useRef, useState, useEffect } from "react";

// AI Glasses Styler - Single-file React component
// Tailwind CSS assumed to be available in the project.
// Usage: import and render <AIGlassesStyler /> in your app.
// Notes and next steps are commented at the bottom of this file.

export default function AIGlassesStyler() {
  const [selfieFile, setSelfieFile] = useState(null);
  const [glassesFile, setGlassesFile] = useState(null);
  const [selfieUrl, setSelfieUrl] = useState(null);
  const [glassesUrl, setGlassesUrl] = useState(null);

  // Transform state for glasses overlay
  const [posX, setPosX] = useState(0.5); // relative (0..1) across selfie width
  const [posY, setPosY] = useState(0.43); // relative (0..1) across selfie height
  const [scale, setScale] = useState(0.35); // relative to selfie width
  const [rotation, setRotation] = useState(0); // degrees
  const [opacity, setOpacity] = useState(1);

  const canvasRef = useRef(null);
  const selfieImgRef = useRef(new Image());
  const glassesImgRef = useRef(new Image());

  // When files change, create object URLs and set images
  useEffect(() => {
    if (selfieFile) {
      const url = URL.createObjectURL(selfieFile);
      setSelfieUrl(url);
      const img = selfieImgRef.current;
      img.onload = () => drawCanvas();
      img.src = url;
      return () => URL.revokeObjectURL(url);
    }
  }, [selfieFile]);

  useEffect(() => {
    if (glassesFile) {
      const url = URL.createObjectURL(glassesFile);
      setGlassesUrl(url);
      const img = glassesImgRef.current;
      img.onload = () => drawCanvas();
      img.src = url;
      return () => URL.revokeObjectURL(url);
    }
  }, [glassesFile]);

  // Redraw whenever transform state changes
  useEffect(() => {
    drawCanvas();
  }, [posX, posY, scale, rotation, opacity]);

  function handleFileInput(e, setter) {
    const f = e.target.files && e.target.files[0];
    if (f) setter(f);
  }

  function drawCanvas() {
    const canvas = canvasRef.current;
    const selfieImg = selfieImgRef.current;
    const glassesImg = glassesImgRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    // Set canvas size based on selfie (or fallback)
    const w = selfieImg && selfieImg.src ? selfieImg.width : 800;
    const h = selfieImg && selfieImg.src ? selfieImg.height : 800;
    // Limit canvas max size for performance
    const maxDim = 1200;
    let scaleRatio = 1;
    if (Math.max(w, h) > maxDim) scaleRatio = maxDim / Math.max(w, h);
    canvas.width = Math.round(w * scaleRatio);
    canvas.height = Math.round(h * scaleRatio);

    // clear
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // draw selfie as background (cover)
    if (selfieImg && selfieImg.src) {
      // draw image to cover the canvas
      ctx.drawImage(selfieImg, 0, 0, canvas.width, canvas.height);
    } else {
      // placeholder
      ctx.fillStyle = "#f3f4f6";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#9ca3af";
      ctx.font = "20px sans-serif";
      ctx.fillText("Upload a selfie to start", 20, 40);
    }

    // draw glasses with transforms
    if (glassesImg && glassesImg.src) {
      const gW = glassesImg.width;
      const gH = glassesImg.height;
      // compute target size based on selfie canvas
      const targetW = canvas.width * scale;
      const targetH = (gH / gW) * targetW;
      const x = canvas.width * posX - targetW / 2;
      const y = canvas.height * posY - targetH / 2;

      ctx.save();
      ctx.translate(x + targetW / 2, y + targetH / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.globalAlpha = opacity;
      ctx.drawImage(glassesImg, -targetW / 2, -targetH / 2, targetW, targetH);
      ctx.restore();
    }
  }

  async function handleDownload() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const data = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = data;
    a.download = "selfie-with-glasses.png";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  // Example function: send both images to a backend AI service which returns a composed image
  // The backend is expected to handle: face detection, segmentation, realistic render, and return an image URL or binary.
  async function handleGenerateWithAI() {
    if (!selfieFile || !glassesFile) {
      alert("Please upload both a selfie and a glasses image before using the AI generator.");
      return;
    }

    // Build form data
    const fd = new FormData();
    fd.append("selfie", selfieFile);
    fd.append("glasses", glassesFile);
    // You can optionally include the current transform as a hint for the AI
    fd.append("hintPosX", posX);
    fd.append("hintPosY", posY);
    fd.append("hintScale", scale);
    fd.append("hintRotation", rotation);

    // POST to your server endpoint (implement server-side AI there)
    // Replace `/api/ai-compose` with your real endpoint.
    try {
      const res = await fetch("/api/ai-compose", {
        method: "POST",
        body: fd,
      });
      if (!res.ok) throw new Error("Server returned " + res.status);
      // Expect JSON with { imageUrl: "..." } or binary image response
      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        const json = await res.json();
        if (json.imageUrl) {
          // Load returned image into selfie layer for preview
          selfieImgRef.current.onload = () => {
            setSelfieUrl(json.imageUrl);
            selfieImgRef.current.src = json.imageUrl;
          };
          selfieImgRef.current.src = json.imageUrl;
        } else if (json.base64) {
          selfieImgRef.current.src = json.base64;
        }
      } else {
        // If binary image returned, convert to blob and show
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        selfieImgRef.current.onload = () => drawCanvas();
        selfieImgRef.current.src = url;
      }
    } catch (err) {
      console.error(err);
      alert("AI generation failed — check the console for details.");
    }
  }

  function handleResetTransforms() {
    setPosX(0.5);
    setPosY(0.43);
    setScale(0.35);
    setRotation(0);
    setOpacity(1);
  }

  return (
    <div className="max-w-5xl mx-auto p-6">
      <h1 className="text-2xl font-bold mb-4">AI Glasses Styler — prototype</h1>

      <div className="grid md:grid-cols-3 gap-6">
        <div className="md:col-span-1 space-y-4">
          <label className="block">
            <span className="text-sm font-medium">Upload selfie</span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => handleFileInput(e, setSelfieFile)}
              className="mt-1 block w-full text-sm"
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium">Upload glasses (PNG with transparency recommended)</span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => handleFileInput(e, setGlassesFile)}
              className="mt-1 block w-full text-sm"
            />
          </label>

          <div className="mt-2">
            <button
              onClick={handleGenerateWithAI}
              className="inline-block px-4 py-2 bg-indigo-600 text-white rounded-md mr-2"
            >
              Generate with AI (server-side)
            </button>
            <button onClick={handleDownload} className="inline-block px-4 py-2 border rounded-md">
              Download current
            </button>
          </div>

          <details className="mt-4 p-3 border rounded bg-white">
            <summary className="cursor-pointer font-medium">Transform controls</summary>
            <div className="mt-3 space-y-3">
              <div>
                <label className="text-sm">Horizontal position</label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.001"
                  value={posX}
                  onChange={(e) => setPosX(Number(e.target.value))}
                  className="w-full"
                />
              </div>
              <div>
                <label className="text-sm">Vertical position</label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.001"
                  value={posY}
                  onChange={(e) => setPosY(Number(e.target.value))}
                  className="w-full"
                />
              </div>
              <div>
                <label className="text-sm">Scale</label>
                <input
                  type="range"
                  min="0.05"
                  max="1"
                  step="0.001"
                  value={scale}
                  onChange={(e) => setScale(Number(e.target.value))}
                  className="w-full"
                />
              </div>
              <div>
                <label className="text-sm">Rotation (degrees)</label>
                <input
                  type="range"
                  min="-45"
                  max="45"
                  step="0.1"
                  value={rotation}
                  onChange={(e) => setRotation(Number(e.target.value))}
                  className="w-full"
                />
              </div>
              <div>
                <label className="text-sm">Opacity</label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={opacity}
                  onChange={(e) => setOpacity(Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <div className="flex gap-2">
                <button onClick={handleResetTransforms} className="px-3 py-1 border rounded">
                  Reset
                </button>
                <button
                  onClick={() => {
                    // quick auto-fit: put glasses at default relative position and scale based on selfie width
                    setPosX(0.5);
                    setPosY(0.43);
                    setScale(0.35);
                    setRotation(0);
                  }}
                  className="px-3 py-1 border rounded"
                >
                  Auto-fit
                </button>
              </div>
            </div>
          </details>

          <div className="mt-4 text-sm text-gray-600">
            <p>
              This frontend composes the glasses PNG over the selfie using a canvas. For realistic results (correct
              perspective, occlusion with hair, shading), implement a server-side AI step that: 1) segments the face and
              hair, 2) fits the glasses using face landmarks, and 3) renders shadows/highlights. The <code>Generate with AI</code>
              button posts files to <code>/api/ai-compose</code> — implement that endpoint with your AI pipeline.
            </p>
          </div>
        </div>

        <div className="md:col-span-2">
          <div className="bg-white p-3 rounded shadow-sm">
            <div className="flex items-start gap-4">
              <div className="w-full">
                <div className="border rounded overflow-hidden">
                  <canvas ref={canvasRef} className="w-full block" style={{ maxHeight: 720 }} />
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div className="text-center">
                    <div className="text-xs text-gray-500">Selfie preview</div>
                    {selfieUrl ? (
                      <img src={selfieUrl} alt="selfie" className="mx-auto mt-1 max-h-28 object-contain" />
                    ) : (
                      <div className="h-20 flex items-center justify-center text-gray-400">No selfie</div>
                    )}
                  </div>
                  <div className="text-center">
                    <div className="text-xs text-gray-500">Glasses preview</div>
                    {glassesUrl ? (
                      <img src={glassesUrl} alt="glasses" className="mx-auto mt-1 max-h-28 object-contain" />
                    ) : (
                      <div className="h-20 flex items-center justify-center text-gray-400">No glasses</div>
                    )}
                  </div>
                </div>

                <div className="mt-4 text-sm text-gray-500">
                  Tip: use a glasses photo with transparent background (PNG) for best results. If you only have a photo
                  with background, the server-side AI should segment the glasses and produce a transparent PNG.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <hr className="my-6" />

      <div className="prose max-w-none text-sm text-gray-700">
        <h3>Implementation notes & next steps</h3>
        <ul>
          <li>
            <strong>Server-side AI</strong>: implement an endpoint <code>/api/ai-compose</code> that accepts a selfie and a
            glasses image. The backend should: detect face landmarks (e.g. MediaPipe Face Mesh or Dlib), estimate
            glasses 2D transform, optionally perform matting/segmentation and relighting, then return the composed
            image (PNG/JPEG). You can use models from TensorFlow, PyTorch, or commercial APIs.
          </li>
          <li>
            <strong>Privacy</strong>: never store images longer than necessary. Use HTTPS, clear temporary files after
            processing, and inform users about how images are used.
          </li>
          <li>
            <strong>Scaling</strong>: for many concurrent users, use a job queue (e.g. Redis + worker) and object storage
            (S3) for temporary assets.
          </li>
          <li>
            <strong>Advanced fitting</strong>: for better automatic placement, run a face-landmark pass client-side using
            <code>@tensorflow-models/face-landmarks-detection</code> or server-side with a robust detector. Use the eye
            corner landmarks to anchor glasses width and rotation.
          </li>
        </ul>
      </div>
    </div>
  );
}

/*
  LICENSE & USAGE
  - This component is a starting point (prototype) and intentionally keeps the "AI" step on the server.
  - You can integrate with any image/vision model on the backend. If you want, I can also provide a sample Node.js
    server that uses TensorFlow or a third-party API to do segmentation and landmark-based fitting.
*/
