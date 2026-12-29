'use client';

import { useState } from 'react';

interface Org {
  id: string;
  name: string;
  email: string;
  created_at: string;
}

export default function CreateOrgForm({ initialOrgs }: { initialOrgs: Org[] }) {
  const [orgs, setOrgs] = useState<Org[]>(initialOrgs);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [plan, setPlan] = useState<'Starter' | 'Pro' | 'Enterprise'>('Starter');
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMsg(null);

    const res = await fetch('/api/admin/organizations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, plan }),
    });
    const json = await res.json();

    if (res.ok) {
      setOrgs(prev => [json.org, ...prev]);
      setName('');
      setEmail('');
      setMsg({ ok: true, text: `Organizacija kreirana. Invite poslan na ${json.org.email}.` });
    } else {
      setMsg({ ok: false, text: json.error ?? 'Greška.' });
    }
    setLoading(false);
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Obriši organizaciju "${name}"? Ova radnja je trajna.`)) return;
    setDeletingId(id);

    const res = await fetch('/api/admin/organizations', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });

    if (res.ok) {
      setOrgs(prev => prev.filter(o => o.id !== id));
    } else {
      const json = await res.json();
      setMsg({ ok: false, text: json.error ?? 'Greška pri brisanju.' });
    }
    setDeletingId(null);
  }

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-violet-400 inline-block" />
        B2B organizacije
      </h2>

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <p className="text-sm text-slate-500">Kreiraj organizaciju i pošalji invite na email vlasnika.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            placeholder="Naziv organizacije"
            value={name}
            onChange={e => setName(e.target.value)}
            required
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
          />
          <input
            type="email"
            placeholder="Email vlasnika"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
          />
        </div>
        <div className="flex gap-2">
          {(['Starter', 'Pro', 'Enterprise'] as const).map(p => (
            <button
              key={p}
              type="button"
              onClick={() => setPlan(p)}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                plan === p
                  ? 'bg-violet-600 text-white border-violet-600'
                  : 'bg-white text-slate-600 border-slate-300 hover:border-violet-400'
              }`}
            >
              {p}
              <span className="block font-normal opacity-70">
                {p === 'Starter' ? '25/mj' : p === 'Pro' ? '100/mj' : '300/mj'}
              </span>
            </button>
          ))}
        </div>
        <button
          type="submit"
          disabled={loading}
          className="bg-violet-600 text-white text-sm font-semibold px-5 py-2 rounded-lg hover:bg-violet-700 disabled:opacity-50 transition-colors"
        >
          {loading ? 'Kreiram...' : 'Kreiraj i pošalji invite'}
        </button>
        {msg && (
          <p className={`text-sm ${msg.ok ? 'text-green-600' : 'text-red-600'}`}>{msg.text}</p>
        )}
      </form>

      {orgs.length > 0 && (
        <div className="space-y-2">
          {orgs.map(org => (
            <div key={org.id} className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex items-center justify-between gap-4">
              <div>
                <p className="font-medium text-slate-800 text-sm">{org.name}</p>
                <p className="text-xs text-slate-400">{org.email}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <p className="text-xs text-slate-400">
                  {new Date(org.created_at).toLocaleDateString('hr-HR')}
                </p>
                <button
                  onClick={() => handleDelete(org.id, org.name)}
                  disabled={deletingId === org.id}
                  className="text-xs text-red-500 hover:text-red-700 disabled:opacity-40 transition-colors"
                  title="Obriši organizaciju"
                >
                  {deletingId === org.id ? '...' : '✕'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
