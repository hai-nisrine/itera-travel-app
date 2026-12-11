import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { MantineProvider, createTheme } from '@mantine/core'
import '@mantine/core/styles.layer.css'
import '@mantine/dates/styles.layer.css'
import App from './App.jsx'
import './styles.css'
import './motion.css'

// Itera orange as Mantine's main color (index 6 is the one Mantine uses by default)
const theme = createTheme({
  primaryColor: 'itera',
  colors: {
    itera: [
      '#fff3ea', '#fde3d2', '#fbc6a4', '#f9a772', '#f88b48',
      '#f7792d', '#f76b15', '#dc5a08', '#c44f04', '#ab4200',
    ],
  },
  fontFamily: 'inherit',
})

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <MantineProvider theme={theme}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </MantineProvider>
  </React.StrictMode>
)