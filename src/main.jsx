import { StrictMode, Component } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'

// Without this, one unreadable record leaves every device on a blank page.
class ErrorBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 20, background: '#0f0f0a', color: '#e8e0c8', fontFamily: 'Georgia,serif' }}>
      <div>Something went wrong showing this screen. Your saved data has not been changed.</div>
      <button style={{ padding: '10px 20px', fontSize: 16 }} onClick={() => window.location.reload()}>Reload</button>
    </div>
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
