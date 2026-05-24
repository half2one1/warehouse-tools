# Stockpile AR (WebODM Photogrammetry Engine)

This project is a real-time stockpile volume measurement system. It uses a smartphone camera to capture images of a stockpile, transmits them to a local Mac server, and utilizes a true photogrammetry engine (WebODM) to generate a 3D mesh. The 3D mesh is then scaled using a reference object to calculate the true real-world volume and weight of the material.

## Architecture

1. **Frontend (Firebase Hosting):** A React web application that captures camera frames as JPEG images and provides an interactive 3D viewer (Three.js) to calibrate the scale and calculate volume.
2. **Backend Orchestrator (Node.js Express):** Runs locally on your Mac. It receives the massive image payload from the smartphone, orchestrates the photogrammetry task, and extracts the generated `.obj` 3D model.
3. **Photogrammetry Engine (Docker / WebODM):** Runs locally on your Mac inside Docker (`opendronemap/nodeodm`). It does the heavy lifting of stitching the 2D images into a 3D point cloud and mesh.

---

## 🚀 How to Run the App

Whenever you want to head out into the warehouse to measure a stockpile, you **must ensure the backend infrastructure is running on your Mac.** 

### Step 1: Start the Docker Engine (WebODM)
The photogrammetry engine requires Docker. Open your terminal and run:
```bash
docker run -d -p 3001:3000 opendronemap/nodeodm
```
*(Note: If you already have it running from a previous session, you do not need to run this command again. You can check if it's running via Docker Desktop or by typing `docker ps`).*

### Step 2: Start the Node.js Backend
The Express backend acts as the bridge between your phone and WebODM. Open a terminal in the `server` directory and start it:
```bash
cd server
node index.js
```
The backend will start and listen on port `8089`. It is configured to handle the heavy image uploads and unzip the 3D models.

### Step 3: Open the Web App on Your Phone
1. Ensure your phone is connected to the same network as your Mac (or that your Mac's port `8089` is correctly port-forwarded, e.g., to `3040`).
2. Open the Firebase web app: **[https://warehouse-stockpile-12345.web.app](https://warehouse-stockpile-12345.web.app)**

---

## 📐 How to Measure a Stockpile

1. **Scan:** Open the app on your phone, tap **Start Scan**, and slowly walk around the stockpile for 10-15 seconds to capture it from multiple angles. Make sure your "reference shaft" (or an object of known length) is visible in the photos next to the pile!
2. **Process:** Tap **Process 3D Model**. Your Mac will begin crunching the images. This can take several minutes.
3. **Calibrate:** Once complete, tap **Open 3D Viewer & Calibrate**.
4. **Scale & Calculate:** 
   - Tap one end of your reference shaft on the 3D model (Red Dot).
   - Tap the other end of the shaft (Blue Dot).
   - Type the real-world distance (in meters) into the input box.
   - Tap **Calibrate**. The app will immediately display the true **Volume (m³)** and **Weight (Tonnes)**.

---

## 🛑 Shutting Down
When you are done measuring for the day:
- You can stop the Node.js server by pressing `Ctrl + C` in the terminal.
- You can stop the Docker container via Docker Desktop (or `docker stop <container_id>`) to free up your Mac's CPU and memory.
