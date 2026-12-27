import React, { useState } from 'react';
import { useCivic } from '../../context/CivicContext';

export function SettingsPage() {
  const { user, activeRole, isDemoMode, savePreferences, resetPassword } = useCivic();

  const [displayName, setDisplayName] = useState(user?.displayName || `Demo ${activeRole}`);
  const [notifyStatus, setNotifyStatus] = useState(user?.notifyStatusUpdates ?? true);
  const [notifyNearby, setNotifyNearby] = useState(user?.notifyNearbyAlerts ?? true);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await savePreferences({
        displayName,
        notifyStatusUpdates: notifyStatus,
        notifyNearbyAlerts: notifyNearby,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div className="space-y-1">
        <h2 className="text-xl sm:text-2xl font-semibold text-white">Profile & Settings</h2>
        <p className="text-sm text-slate-400">
          Manage your display profile, notification preferences, privacy controls, and role details.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-5 sm:p-6 space-y-5"
      >
        <div className="space-y-1.5">
          <label htmlFor="set-name" className="text-xs font-medium text-slate-300">
            Display Name
          </label>
          <input
            id="set-name"
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full px-3.5 py-2 text-sm bg-[#060B16] border border-[#1E2E4E] rounded-lg text-white"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm pt-2 border-t border-[#1E2E4E]">
          <div>
            <p className="text-xs text-slate-400">Account Email</p>
            <p className="text-slate-200 mt-0.5">{isDemoMode ? 'demo@civicflow.example' : user?.email || '—'}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Assigned Role</p>
            <p className="text-cyan-400 capitalize font-medium mt-0.5">{activeRole}</p>
          </div>
        </div>

        <div className="space-y-3 pt-2 border-t border-[#1E2E4E]">
          <p className="text-xs font-medium text-slate-300">Notification Preferences</p>
          <label className="flex items-center gap-2.5 text-sm text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={notifyStatus}
              onChange={(e) => setNotifyStatus(e.target.checked)}
              className="rounded border-[#1E2E4E] bg-[#060B16] text-blue-600"
            />
            Status updates for my submitted complaints
          </label>
          <label className="flex items-center gap-2.5 text-sm text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={notifyNearby}
              onChange={(e) => setNotifyNearby(e.target.checked)}
              className="rounded border-[#1E2E4E] bg-[#060B16] text-blue-600"
            />
            Nearby civic infrastructure notices
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-medium bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-lg transition-colors"
          >
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
          {!isDemoMode && user?.email && (
            <button
              type="button"
              onClick={() => resetPassword(user.email)}
              className="px-4 py-2 text-sm font-medium bg-[#16223B] hover:bg-[#1E2E4E] text-slate-200 border border-[#1E2E4E] rounded-lg transition-colors"
            >
              Send Password Reset Email
            </button>
          )}
        </div>
      </form>

      <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-5 space-y-2 text-xs text-slate-400 leading-relaxed">
        <p className="text-sm font-semibold text-white">Privacy & Role Security</p>
        <p>
          Optional contact email and phone fields on complaints are written to an isolated subcollection accessible only to the reporting citizen and authorized municipal staff. Role promotions to Authority or Administrator cannot be self-assigned and are enforced by Firestore security rules.
        </p>
      </div>
    </div>
  );
}
