import { Component, StrictMode, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

class Boundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Masar error', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main dir="rtl" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: '#f3f5ef', color: '#17352c', fontFamily: 'Tahoma, Arial, sans-serif' }}>
        <section style={{ maxWidth: 540, width: '100%', background: '#fff', border: '1px solid #dce4d8', borderRadius: 22, padding: 28, textAlign: 'center' }}>
          <h1 style={{ fontSize: 24, margin: '0 0 10px' }}>تعذر تشغيل مساحة العمل</h1>
          <p style={{ color: '#6f7f75', fontSize: 14, lineHeight: 2 }}>أعد تحميل الصفحة. إذا تكرر الخطأ فامسح بيانات الموقع لهذا التطبيق ثم أعد المحاولة.</p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 18 }}>
            <button onClick={() => location.reload()} style={{ border: 0, borderRadius: 10, background: '#173e35', color: '#fff', padding: '11px 18px', fontWeight: 700 }}>إعادة التحميل</button>
            <button onClick={() => { try { localStorage.removeItem('masar-workspace-v3'); } catch { /* ignore */ } location.reload(); }} style={{ border: '1px solid #d9e1d6', borderRadius: 10, background: '#fff', color: '#6d5030', padding: '11px 18px', fontWeight: 700 }}>بدء مساحة جديدة</button>
          </div>
          <details style={{ marginTop: 18, fontSize: 11, color: '#8a968f', direction: 'ltr', textAlign: 'left' }}><summary style={{ direction: 'rtl', textAlign: 'right' }}>التفاصيل</summary><pre style={{ whiteSpace: 'pre-wrap' }}>{this.state.error.message}</pre></details>
        </section>
      </main>
    );
  }
}

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(<StrictMode><Boundary><App /></Boundary></StrictMode>);
}
