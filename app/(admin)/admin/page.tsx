import { createClient, createServiceClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import PrintButton from './PrintButton';
import UpdateStatusForm from './UpdateStatusForm';
import SentSection from './SentSection';
import CreateOrgForm from './CreateOrgForm';
import { getPrinterStatus } from '@/lib/printnode';
import { getDispatchEstimate } from '@/lib/dispatch-estimate';
import type { User, Contest, Document } from '@/types/database';

interface AppRow {
  id: string;
  status_placanja: string;
  status_slanja: string;
  tracking_code: string | null;
  final_pdf_path: string | null;
  created_at: string;
  paid_at: string | null;
  sent_at: string | null;
  include_completeness_check: boolean;
  completeness_result: { complete: boolean; score: number } | null;
  users: User | null;
  contests: Contest | null;
  documents: Document[];
}

const BADGE_COLORS: Record<string, string> = {
  u_obradi: 'bg-yellow-100 text-yellow-800',
  poslano: 'bg-blue-100 text-blue-800',
  uruceno: 'bg-green-100 text-green-800',
};

function DeadlineBadge({ rokPrijave }: { rokPrijave: string | null }) {
  if (!rokPrijave) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const deadline = new Date(rokPrijave + 'T12:00:00');
  const daysLeft = Math.ceil((deadline.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (daysLeft < 0) {
    return (
      <span className="text-xs px-2.5 py-1 rounded-full font-semibold bg-gray-100 text-gray-500">
        Rok istekao
      </span>
    );
  }

  const color = daysLeft <= 2
    ? 'bg-red-100 text-red-700 border border-red-200'
    : daysLeft <= 5
      ? 'bg-orange-100 text-orange-700 border border-orange-200'
      : 'bg-green-100 text-green-700 border border-green-200';

  return (
    <span className={`text-xs px-2.5 py-1 rounded-full font-semibold ${color}`}>
      {daysLeft === 0 ? 'Danas!' : daysLeft === 1 ? 'Sutra!' : `${daysLeft} dana do roka`}
    </span>
  );
}

export default async function AdminPage() {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile } = await supabase.from('users').select('is_admin').eq('id', user.id).single();
  if (!profile?.is_admin) redirect('/contests');

  const SENT_PAGE = 25;

  const printerStatus = await getPrinterStatus().catch(() => null);

  // Fetch pending (u_obradi) — sve, bez limita (obično malo)
  const { data: pendingApps } = await supabase
    .from('applications')
    .select(`
      id, status_placanja, status_slanja, tracking_code,
      final_pdf_path, created_at, paid_at, sent_at,
      include_completeness_check, completeness_result,
      users ( ime, prezime, email, adresa_posiljatelja, oib ),
      contests ( id, naslov, institucija, adresa_primatelja, rok_prijave, izvor_link ),
      documents ( id, document_type, naziv_datoteke, redoslijed_ispisa, storage_path, velicina_bytes )
    `)
    .eq('status_placanja', 'paid')
    .eq('status_slanja', 'u_obradi')
    .is('deleted_at', null)
    .order('paid_at', { ascending: true });

  // Fetch sent (poslano/uruceno) — prvih SENT_PAGE + 1 da znamo ima li više
  const { data: sentApps } = await supabase
    .from('applications')
    .select(`
      id, status_slanja, sent_at, paid_at, tracking_code,
      users ( ime, prezime, adresa_posiljatelja ),
      contests ( naslov, institucija, adresa_primatelja )
    `)
    .eq('status_placanja', 'paid')
    .neq('status_slanja', 'u_obradi')
    .is('deleted_at', null)
    .order('sent_at', { ascending: false, nullsFirst: false })
    .limit(SENT_PAGE + 1);

  const svc = createServiceClient();
  const { data: orgsRaw } = await svc
    .from('organizations')
    .select('id, name, email, created_at')
    .order('created_at', { ascending: false }) as {
      data: Array<{ id: string; name: string; email: string; created_at: string }> | null;
    };
  const orgs = orgsRaw ?? [];

  const pending = (pendingApps ?? []) as unknown as AppRow[];

  // Sortiraj čekajuće po roku prijave (najhitnije prvo)
  pending.sort((a, b) => {
    const ra = (a.contests as unknown as Contest)?.rok_prijave ?? '9999';
    const rb = (b.contests as unknown as Contest)?.rok_prijave ?? '9999';
    return ra.localeCompare(rb);
  });

  const sentRaw = (sentApps ?? []) as unknown as Array<{
    id: string; status_slanja: string; sent_at: string | null; paid_at: string | null;
    tracking_code: string | null;
    users: { ime: string; prezime: string; adresa_posiljatelja: string | null } | null;
    contests: { naslov: string; institucija: string; adresa_primatelja: string } | null;
  }>;
  const hasMoreSent = sentRaw.length > SENT_PAGE;
  const sentForClient = sentRaw.slice(0, SENT_PAGE).map(a => ({
    id: a.id,
    status_slanja: a.status_slanja,
    sent_at: a.sent_at,
    paid_at: a.paid_at,
    userName: `${a.users?.ime ?? ''} ${a.users?.prezime ?? ''}`.trim(),
    contestName: a.contests?.naslov ?? '',
    institucija: a.contests?.institucija ?? '',
    trackingCode: a.tracking_code,
    adresaPosiljatelja: a.users?.adresa_posiljatelja ?? null,
    adresaPrimatelja: a.contests?.adresa_primatelja ?? null,
  }));

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Obrada natječaja</h1>
          <p className="text-sm text-gray-500 mt-1">
            {pending.length} čeka ispis · {sentForClient.length}{hasMoreSent ? '+' : ''} poslano
          </p>
        </div>
      </div>

      {/* Printer status banner */}
      {printerStatus === null ? (
        <div className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-800">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500 shrink-0"></span>
          <span><strong>Printer nedostupan</strong> — nije moguće dohvatiti status PrintNode printera. Provjerite API ključ ili vezu.</span>
        </div>
      ) : !['connected', 'online'].includes(printerStatus.state) ? (
        <div className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-800">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse shrink-0"></span>
          <span>
            <strong>Printer offline:</strong> {printerStatus.name}
            {printerStatus.computer?.name && ` (računalo: ${printerStatus.computer.name})`}
            {' '}— status: <code className="bg-red-100 px-1 rounded">{printerStatus.state}</code>
          </span>
        </div>
      ) : (
        <div className="flex items-center gap-3 bg-green-50 border border-green-200 rounded-xl px-4 py-3 text-sm text-green-800">
          <span className="w-2.5 h-2.5 rounded-full bg-green-500 shrink-0"></span>
          <span>Printer spreman: <strong>{printerStatus.name}</strong></span>
        </div>
      )}

      {/* ── ČEKA ISPIS ───────────────────────── */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-yellow-400 inline-block"></span>
          Čeka ispis
        </h2>

        {pending.length === 0 && (
          <p className="text-gray-400 text-sm">Nema prijava koje čekaju ispis.</p>
        )}

        {pending.map(app => {
          const c = app.contests as unknown as Contest;
          return <ApplicationCard key={app.id} app={app} rokPrijave={c?.rok_prijave ?? null} />;
        })}
      </section>

      {/* ── POSLANO ───────────────────────── */}
      {sentForClient.length > 0 && <SentSection apps={sentForClient} hasMore={hasMoreSent} />}

      {/* ── B2B ORGANIZACIJE ─────────────── */}
      <CreateOrgForm initialOrgs={orgs} />
    </div>
  );
}

function ApplicationCard({ app, rokPrijave }: { app: AppRow; rokPrijave: string | null }) {
  const u = app.users as unknown as User;
  const c = app.contests as unknown as Contest;
  const docs = (app.documents as unknown as (Document & { storage_path: string })[]) ?? [];

  return (
    <div className="bg-white border rounded-xl p-5 space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-gray-900 truncate">{c?.naslov}</h3>
          <p className="text-sm text-gray-500">{c?.institucija}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
          {app.include_completeness_check && (
            app.completeness_result === null
              ? <span className="text-xs px-2.5 py-1 rounded-full font-semibold bg-slate-100 text-slate-500 border border-slate-200">🔍 Provjera u tijeku</span>
              : app.completeness_result.complete
                ? <span className="text-xs px-2.5 py-1 rounded-full font-semibold bg-green-50 text-green-700 border border-green-200">✓ Potpuno ({app.completeness_result.score}%)</span>
                : <span className="text-xs px-2.5 py-1 rounded-full font-semibold bg-amber-50 text-amber-700 border border-amber-200">⚠ Nepotpuno ({app.completeness_result.score}%)</span>
          )}
          <DeadlineBadge rokPrijave={rokPrijave} />
          {(() => {
            const est = getDispatchEstimate(app.paid_at);
            return (
              <span className={`text-xs px-2.5 py-1 rounded-full font-semibold border ${est.sameDay ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-600 border-slate-200'}`}>
                📬 {est.short}
              </span>
            );
          })()}
          <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${BADGE_COLORS[app.status_slanja]}`}>
            U obradi
          </span>
        </div>
      </div>

      {/* Podaci za kovertu */}
      <div className="grid grid-cols-2 gap-4 bg-gray-50 rounded-lg p-4 text-sm">
        <div>
          <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-1">Pošiljatelj</p>
          <p className="font-medium">{u?.ime} {u?.prezime}</p>
          <p className="text-gray-600">{u?.adresa_posiljatelja}</p>
          {u?.oib && <p className="text-gray-400 text-xs">OIB: {u.oib}</p>}
        </div>
        <div>
          <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-1">Primatelj</p>
          <p className="font-medium">{c?.institucija}</p>
          <p className="text-gray-600">{c?.adresa_primatelja}</p>
          {c?.id && (
            <a
              href={`/contests/${c.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-blue-500 hover:underline mt-1 inline-block"
            >
              Provjeri natječaj →
            </a>
          )}
        </div>
      </div>

      {/* Dokumenti */}
      {docs.length > 0 && (
        <div>
          <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-2">
            Dokumenti ({docs.length})
          </p>
          <div className="space-y-1">
            {docs.sort((a, b) => a.redoslijed_ispisa - b.redoslijed_ispisa).map(doc => (
              <div key={doc.id} className="flex items-center gap-2 text-sm text-gray-600">
                <span className="text-gray-300 w-4 shrink-0">{doc.redoslijed_ispisa + 1}.</span>
                <span className="flex-1 truncate">{doc.naziv_datoteke ?? doc.document_type}</span>
                <span className="text-xs text-gray-400 shrink-0">({doc.document_type})</span>
                <a
                  href={`/api/admin/download?path=${encodeURIComponent(doc.storage_path)}`}
                  className="shrink-0 text-xs text-blue-500 hover:underline"
                  download
                >
                  ↓ preuzmi
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Akcije */}
      <div className="flex items-center gap-3 pt-1 flex-wrap">
        <PrintButton applicationId={app.id} hasPdf={!!app.final_pdf_path} />
        {app.final_pdf_path && (
          <a
            href={`/api/admin/download?path=${encodeURIComponent(app.final_pdf_path)}&bucket=final-pdfs-private`}
            className="text-xs text-gray-500 hover:underline"
            download
          >
            ↓ finalni PDF
          </a>
        )}
        <UpdateStatusForm
          applicationId={app.id}
          currentStatus={app.status_slanja as 'u_obradi' | 'poslano' | 'uruceno'}
          currentTrackingCode={app.tracking_code}
        />
      </div>
    </div>
  );
}
