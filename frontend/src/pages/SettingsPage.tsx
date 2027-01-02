import { useState } from 'react';
import { Server, Save, CheckCircle2, AlertTriangle, Sparkles, Trash2, Info } from 'lucide-react';
import { getApiBase, getApiBaseSource, setApiBase, isDemoMode } from '@/lib/api';
import type { ApiBaseSource } from '@/lib/api';
import { useNavigate } from '@/lib/router';

const SOURCE_LABEL: Record<ApiBaseSource, string> = {
  override: 'saved in this browser (overrides VITE_API_BASE_URL)',
  env: 'from VITE_API_BASE_URL in the frontend .env file',
  none: 'not configured',
};

export function SettingsPage() {
  const nav = useNavigate();
  const [url, setUrl] = useState(getApiBase());
  const [saved, setSaved] = useState(false);
  // Re-read after every save/disconnect so the panel reflects what the app will
  // actually use, not what it used on first render.
  const [effective, setEffective] = useState(() => ({
    base: getApiBase(),
    source: getApiBaseSource(),
  }));

  const refresh = () => setEffective({ base: getApiBase(), source: getApiBaseSource() });

  const save = () => {
    setApiBase(url);
    refresh();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const disconnect = () => {
    setApiBase('');
    // Falls back to VITE_API_BASE_URL if one is configured, so the input is
    // repopulated from whatever now takes effect rather than blanked.
    const next = getApiBase();
    setUrl(next);
    refresh();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="min-h-screen bg-lagoon-50 pt-[88px]">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="font-display font-bold text-2xl text-ink-900 mb-1">Settings</h1>
        <p className="text-sm text-ink-600 mb-6">Connect SkyHaven to your Airline Booking backend.</p>

        <div className="panel p-6 mb-5 animate-fade-up">
          <div className="flex items-center gap-2.5 mb-4">
            <div className="grid place-items-center w-10 h-10 rounded-xl bg-lagoon-50 text-lagoon-600">
              <Server className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-semibold text-ink-900">Backend connection</h2>
              <p className="text-sm text-ink-600">Your API Gateway address</p>
            </div>
          </div>

          {effective.source === 'none' ? (
            <div className="flex items-start gap-2.5 rounded-xl bg-marigold-50 border border-marigold-100 px-4 py-3 text-sm text-marigold-800 mb-4">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <p>
                Demo mode is active — the app is showing sample data. Enter your API Gateway URL below to connect to your live backend.
                <br />
                {}
                <span className="text-sm text-marigold-700">
                  API base URL in effect: <span className="">(none)</span> · Source: {SOURCE_LABEL.none}
                </span>
              </p>
            </div>
          ) : (
            <div className="flex items-start gap-2.5 rounded-xl bg-success-50 border border-success-100 px-4 py-3 text-sm text-success-700 mb-4">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <p>
                Connected to <span className="font-semibold ">{effective.base}</span>
                <br />
                {}
                <span className="text-sm text-success-600">Source: {SOURCE_LABEL[effective.source]}</span>
              </p>
            </div>
          )}

          <label className="label" htmlFor="api-url">API Gateway URL</label>
          <input
            id="api-url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="http://localhost:5000"
            className="input  text-sm"
          />
          <p className="text-sm text-ink-600 mt-2 flex items-start gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span className="min-w-0 break-words">This is the address your API Gateway runs on. SkyHaven will route flight searches through <code className="bg-ink-50 px-1 rounded">/flightsService</code>, bookings through <code className="bg-ink-50 px-1 rounded">/bookingService</code>, and auth through <code className="bg-ink-50 px-1 rounded">/api/v1/user</code>.</span>
          </p>

          <div className="flex gap-3 mt-5">
            <button onClick={save} className="btn-dark">
              {saved ? <><CheckCircle2 className="w-4 h-4" /> Saved</> : <><Save className="w-4 h-4" /> Save connection</>}
            </button>
            {!isDemoMode() && (
              <button onClick={disconnect} className="btn-outline text-danger-600 border-danger-200 hover:bg-danger-50">
                <Trash2 className="w-4 h-4" /> Disconnect
              </button>
            )}
          </div>
        </div>

        <div className="panel p-6 animate-fade-up" style={{ animationDelay: '60ms' }}>
          <div className="flex items-center gap-2.5 mb-3">
            <Sparkles className="w-5 h-5 text-marigold-500" />
            <h2 className="font-display font-semibold text-ink-900">How the backend connection works</h2>
          </div>
          <ol className="space-y-3 text-sm text-ink-600">
            <li className="flex gap-3"><span className="grid place-items-center w-5 h-5 rounded-full bg-lagoon-100 text-lagoon-700 text-sm font-bold shrink-0">1</span><span className="min-w-0 break-words">Start all four microservices locally (Flight Service, API Gateway, Booking Service, Notification Service).</span></li>
            <li className="flex gap-3"><span className="grid place-items-center w-5 h-5 rounded-full bg-lagoon-100 text-lagoon-700 text-sm font-bold shrink-0">2</span><span className="min-w-0 break-words">Make sure your API Gateway has <code className="bg-ink-50 px-1 rounded">FLIGHT_SERVICE</code> and <code className="bg-ink-50 px-1 rounded">/api/v1/user</code> configured correctly.</span></li>
            <li className="flex gap-3"><span className="grid place-items-center w-5 h-5 rounded-full bg-lagoon-100 text-lagoon-700 text-sm font-bold shrink-0">3</span><span className="min-w-0 break-words">Enter the gateway's URL above (e.g. <code className="bg-ink-50 px-1 rounded">http://localhost:5000</code>) and save.</span></li>
            <li className="flex gap-3"><span className="grid place-items-center w-5 h-5 rounded-full bg-lagoon-100 text-lagoon-700 text-sm font-bold shrink-0">4</span><span className="min-w-0 break-words">The app switches from sample data to your live backend automatically.</span></li>
          </ol>
          <button onClick={() => nav('/')} className="btn-outline text-sm mt-5">Back to home</button>
        </div>
      </div>
    </div>
  );
}
