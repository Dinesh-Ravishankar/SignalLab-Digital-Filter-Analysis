# Quick start on Windows

1. Install Node.js (Node 20 LTS or Node 22 LTS recommended).
2. Extract `SignalLab_Source_Code.zip` to a folder.
3. Open the extracted `signallab` folder in Visual Studio Code.
4. Open **Terminal → New Terminal**.
5. Run the following commands one at a time:

   ```powershell
   npm install
   npm run dev
   ```

6. Open the local address printed in the terminal, normally `http://localhost:5173`.

To check the mathematical functions and create a production build:

```powershell
npm test
npm run build
```

Do not open `index.html` by double-clicking it. This is a Vite + React + TypeScript project and must be started with the development server.
