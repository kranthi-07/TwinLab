import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import "remixicon/fonts/remixicon.css";
import './styles/globals.css'
import './styles/responsive.css'
import './styles/smoothAnimations.css'
import App from './App.jsx'
import { ThemeProvider } from './context/ThemeContext'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </StrictMode>,
)
