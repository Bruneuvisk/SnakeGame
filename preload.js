// preload.js — bridge seguro pro renderer
const { contextBridge } = require("electron");

contextBridge.exposeInMainWorld("App", {
  name: "Snake (JS + Electron)",
  version: "1.0.0"
});
