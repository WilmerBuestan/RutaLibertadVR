import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { useStore } from './store.js'
import './musica.js'

// Para pruebas: abrir con ?debug y usar window.__store en la consola
if (new URLSearchParams(location.search).has('debug')) window.__store = useStore

createRoot(document.getElementById('root')).render(<App />)
