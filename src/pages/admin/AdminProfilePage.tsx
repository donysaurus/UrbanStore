import React, { useEffect, useState } from 'react';
import { Shield, User } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useAuth } from '../../context/useAuth';

export const AdminProfilePage: React.FC = () => {
  const { user, profile, updateProfile } = useAuth();
  const { showToast } = useStore();

  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [phoneWhatsapp, setPhoneWhatsapp] = useState(profile?.phoneWhatsapp ?? '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setFullName(profile?.fullName ?? '');
    setPhoneWhatsapp(profile?.phoneWhatsapp ?? '');
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await updateProfile({ fullName, phoneWhatsapp });
    setSaving(false);
    if (res.ok) {
      showToast('Profil Admin berhasil diperbarui!', 'success');
    } else {
      showToast(res.error || 'Gagal memperbarui profil Admin.', 'error');
    }
  };

  return (
    <div className="w-full bg-canvas py-8 lg:py-10">
      <div className="max-w-3xl mx-auto px-4 lg:px-10 space-y-8">
        <div className="border-b border-hairline pb-6">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-terracotta block mb-1">
            Pengaturan Akun · Role Admin
          </span>
          <h1 className="font-editorial text-3xl sm:text-4xl uppercase text-ink">
            Profil &amp; Akun Admin
          </h1>
        </div>

        <div className="border border-hairline bg-surface-alt p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between border-b border-hairline pb-4">
            <div className="flex items-center gap-2.5">
              <User className="w-4 h-4 text-ink" />
              <span className="text-[12px] font-semibold uppercase tracking-widest text-ink">
                Identitas Pengelola
              </span>
            </div>
            <span className="px-2.5 py-0.5 bg-terracotta text-canvas text-[10px] font-semibold uppercase tracking-widest inline-flex items-center gap-1">
              <Shield className="w-3 h-3" />
              <span>Role: {profile?.role ?? 'admin'}</span>
            </span>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-widest text-ink block mb-1.5">
                Email Google Terdaftar
              </label>
              <input
                type="email"
                disabled
                value={user?.email ?? ''}
                className="w-full h-11 px-3.5 bg-studio-gray border border-hairline text-[13px] text-muted-slate cursor-not-allowed"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold uppercase tracking-widest text-ink block mb-1.5">
                Nama Lengkap Admin *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nama pengelola (tercatat di riwayat edit produk & laporan)"
                className="w-full h-11 px-3.5 bg-canvas border border-hairline text-[14px] text-ink focus:outline-none focus:border-ink"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold uppercase tracking-widest text-ink block mb-1.5">
                Nomor WhatsApp Admin
              </label>
              <input
                type="tel"
                value={phoneWhatsapp}
                onChange={(e) => setPhoneWhatsapp(e.target.value)}
                placeholder="0812xxxxxxxx"
                className="w-full h-11 px-3.5 bg-canvas border border-hairline text-[14px] text-ink focus:outline-none focus:border-ink"
              />
            </div>

            <div className="p-3.5 border border-hairline bg-canvas text-[12px] text-muted-slate leading-relaxed">
              <strong className="text-ink uppercase text-[11px] tracking-wider block mb-0.5">
                Autentikasi Google OAuth
              </strong>
              Akun Admin ini terhubung melalui Google. Penggantian password tidak tersedia di
              aplikasi karena keamanan akun dikelola langsung oleh Google.
            </div>

            <button
              type="submit"
              disabled={saving}
              className="px-8 py-3 bg-ink text-canvas text-[11px] font-semibold uppercase tracking-widest hover:bg-neutral-800 disabled:bg-neutral-400 transition-colors cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Profil Admin'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
