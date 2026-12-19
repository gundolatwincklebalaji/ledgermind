import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

type Invoice = {
  invoice_no: string;
  vendor: string;
  date: string;
  amount: number;
  risk_score: number;
  verdict: string;
  status: string;
};

function App() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [warning, setWarning] = useState('');
  const [loading, setLoading] = useState(true);

  async function loadInvoices() {
    setLoading(true);
    try {
      const response = await fetch('/api/invoices');
      const data = await response.json();
      setInvoices(data.invoices || []);
      setWarning(data.warning || '');
    } catch {
      setWarning('Failed to load invoices');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadInvoices(); }, []);

  return (
    <main>
      <header>
        <div><span className="logo">L</span><strong>LedgerMind</strong></div>
        <button onClick={loadInvoices}>Reset demo</button>
      </header>
      <section className="toolbar">
        <h1>Invoice Intelligence</h1>
        <button onClick={loadInvoices}>Refresh</button>
      </section>
      {warning && (
        <aside className="warning">
          <strong>Demo mode</strong>
          <span>{warning}. Set MONGODB_URI and MONGODB_DB in your server environment for persistent data.</span>
        </aside>
      )}
      <div className="table-wrap">
        {loading ? <p className="empty">Loading invoices...</p> : (
          <table>
            <thead><tr><th>Invoice</th><th>Vendor</th><th>Date</th><th>Amount</th><th>Risk</th><th>Verdict</th><th>Status</th></tr></thead>
            <tbody>
              {invoices.map((invoice) => (
                <tr key={invoice.invoice_no}>
                  <td>{invoice.invoice_no}</td><td>{invoice.vendor}</td><td>{invoice.date}</td>
                  <td>₹{invoice.amount.toLocaleString('en-IN')}</td><td>{invoice.risk_score}</td>
                  <td>{invoice.verdict}</td><td>{invoice.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {!loading && invoices.length === 0 && <p className="empty">No invoices match the current filter.</p>}
      </div>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode><App /></React.StrictMode>,
);
