import { createRoot } from 'react-dom/client'
import './styles/base.css'
import './styles/layout.css'
import './styles/landing.css'
import './styles/workspace.css'
import './styles/sidebar.css'
import './styles/responsive.css'
import { App } from './App'

createRoot(document.getElementById('root')!).render(<App />)
