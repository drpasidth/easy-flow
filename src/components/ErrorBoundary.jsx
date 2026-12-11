import React from 'react';

// Shows the real error on screen instead of a blank page.
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error(error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 24, fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>
          <h2>Something went wrong</h2>
          <div style={{ color: '#dc2626' }}>{String(this.state.error?.stack || this.state.error)}</div>
          <button onClick={() => { sessionStorage.clear(); location.reload(); }} style={{ marginTop: 16 }}>
            Clear session and reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
