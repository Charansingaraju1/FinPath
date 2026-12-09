import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { UserProfile, FinancialProfile, UserSettings } from '../types';
import { Modal } from '../components/common/Modal';
import {
  User,
  DollarSign,
  Shield,
  Download,
  Trash2,
  Save,
  Check,
  Palette,
  AlertCircle
} from 'lucide-react';

export const SettingsPage: React.FC = () => {
  const { logout, updateUserContext } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [finProfile, setFinProfile] = useState<FinancialProfile | null>(null);
  const [settings, setSettings] = useState<UserSettings>({
    theme: 'terracotta-warm',
    emailNotifications: true,
    privacyMode: false,
  });
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Delete account modal
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchSettings = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const [p, fp, s] = await Promise.all([
        api.getProfile(),
        api.getFinancialProfile(),
        api.getSettings().catch(() => null),
      ]);
      setProfile(p);
      setFinProfile(fp);
      if (s) {
        setSettings(s);
        document.documentElement.dataset.theme = s.theme || 'terracotta-warm';
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !finProfile) return;

    try {
      setSaving(true);
      setErrorMsg(null);
      const [, , savedSettings] = await Promise.all([
        api.updateProfile(profile),
        api.updateFinancialProfile(finProfile),
        api.updateSettings({
          theme: settings.theme,
          emailNotifications: settings.emailNotifications,
          privacyMode: settings.privacyMode,
        }).catch(() => null),
      ]);
      if (savedSettings) {
        setSettings(savedSettings);
        document.documentElement.dataset.theme = savedSettings.theme || 'terracotta-warm';
      }
      updateUserContext({ displayName: profile.displayName });
      setSuccessMsg('Settings saved successfully.');
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportData = async () => {
    try {
      setErrorMsg(null);
      const data = await api.exportUserData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const downloadAnchor = document.createElement('a');
      downloadAnchor.href = url;
      downloadAnchor.download = 'finpath_user_data.json';
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to export user data.');
    }
  };

  const handleDeleteAccount = async () => {
    try {
      setDeleting(true);
      setErrorMsg(null);
      await api.deleteAccount();
      logout();
      navigate('/');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete account.');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen py-20 px-4 max-w-7xl mx-auto flex items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <div className="w-8 h-8 border-3 border-[#C74634] border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-[#79675E]">Loading settings...</p>
        </div>
      </div>
    );
  }

  if (!profile || !finProfile) {
    return (
      <div className="min-h-screen py-16 px-4 max-w-xl mx-auto text-center">
        <div className="bg-[#FFF9F1] rounded-3xl p-8 border border-[#E5D8CB] shadow-soft space-y-4">
          <AlertCircle className="w-10 h-10 text-[#C74634] mx-auto" />
          <h2 className="font-display text-2xl font-bold text-[#49362E]">Unable to Load Settings</h2>
          <p className="text-xs text-[#79675E]">{errorMsg || 'Please retry loading your profile settings.'}</p>
          <button
            type="button"
            onClick={fetchSettings}
            className="px-5 py-2.5 rounded-full text-xs font-semibold text-white bg-[#C74634] hover:bg-[#9E3529]"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto text-left space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-[#E5D8CB]">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#49362E]">Settings & Preferences</h1>
          <p className="text-sm text-[#79675E] mt-1">
            Manage your personal details, financial baseline numbers, data privacy, and exports.
          </p>
        </div>

        {successMsg && (
          <span className="text-xs font-semibold text-[#356B4B] bg-[#DCE8DE] px-3 py-1.5 rounded-full flex items-center gap-1">
            <Check className="w-3.5 h-3.5" /> {successMsg}
          </span>
        )}
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-[#F4E2D9] border border-[#C74634]/40 text-xs font-medium text-[#9E3529] flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {errorMsg}
          </span>
          <button type="button" onClick={() => setErrorMsg(null)} className="font-bold hover:underline">
            Dismiss
          </button>
        </div>
      )}

      <form onSubmit={handleSaveAll} className="space-y-6">
        {/* Profile Details */}
        <div className="bg-[#FFF9F1] rounded-3xl p-6 sm:p-8 border border-[#E5D8CB] shadow-soft space-y-4">
          <h2 className="font-display text-xl font-bold text-[#49362E] flex items-center gap-2">
            <User className="w-5 h-5 text-[#C74634]" />
            Personal Profile
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#49362E] uppercase tracking-wider mb-1">
                Display Name
              </label>
              <input
                type="text"
                value={profile.displayName || ''}
                onChange={(e) => setProfile({ ...profile, displayName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#49362E] uppercase tracking-wider mb-1">
                Age Range
              </label>
              <select
                value={profile.ageRange || '25-34'}
                onChange={(e) => setProfile({ ...profile, ageRange: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E]"
              >
                <option value="18-24">18 - 24</option>
                <option value="25-34">25 - 34</option>
                <option value="35-44">35 - 44</option>
                <option value="45+">45+</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#49362E] uppercase tracking-wider mb-1">
                Country
              </label>
              <input
                type="text"
                value={profile.country || ''}
                onChange={(e) => setProfile({ ...profile, country: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#49362E] uppercase tracking-wider mb-1">
                State / Region
              </label>
              <input
                type="text"
                value={profile.stateRegion || ''}
                onChange={(e) => setProfile({ ...profile, stateRegion: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#49362E] uppercase tracking-wider mb-1">
                Employment Status
              </label>
              <input
                type="text"
                value={profile.educationEmploymentStatus || ''}
                onChange={(e) => setProfile({ ...profile, educationEmploymentStatus: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#49362E] uppercase tracking-wider mb-1">
                Occupation / Field
              </label>
              <input
                type="text"
                value={profile.occupation || ''}
                onChange={(e) => setProfile({ ...profile, occupation: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#49362E] uppercase tracking-wider mb-1">
                Available Hours / Week
              </label>
              <input
                type="number"
                min="1"
                max="60"
                value={profile.availableHoursPerWeek || 10}
                onChange={(e) => setProfile({ ...profile, availableHoursPerWeek: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#49362E] uppercase tracking-wider mb-1">
                Preferred Income Model
              </label>
              <select
                value={profile.preferredIncomeModel || 'FREELANCING'}
                onChange={(e) => setProfile({ ...profile, preferredIncomeModel: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E]"
              >
                <option value="FREELANCING">Freelancing</option>
                <option value="EMPLOYMENT">Employment / Upskilling</option>
                <option value="LOCAL_SERVICES">Local Services</option>
                <option value="DIGITAL_PRODUCTS">Digital Products</option>
                <option value="SMALL_BUSINESS">Small Business</option>
                <option value="SAAS">SaaS</option>
                <option value="UNDECIDED">Undecided</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#49362E] uppercase tracking-wider mb-1">
                Skills & Capabilities
              </label>
              <input
                type="text"
                value={profile.skills || ''}
                onChange={(e) => setProfile({ ...profile, skills: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E]"
              />
            </div>
          </div>
        </div>

        {/* Financial Baseline Numbers */}
        <div className="bg-[#FFF9F1] rounded-3xl p-6 sm:p-8 border border-[#E5D8CB] shadow-soft space-y-4">
          <h2 className="font-display text-xl font-bold text-[#49362E] flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-[#C74634]" />
            Financial Baseline Numbers
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#49362E] uppercase tracking-wider mb-1">
                Monthly Take-Home Income (₹)
              </label>
              <input
                type="number"
                min="0"
                value={finProfile.monthlyTakeHomeIncome || 0}
                onChange={(e) => setFinProfile({ ...finProfile, monthlyTakeHomeIncome: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#49362E] uppercase tracking-wider mb-1">
                Monthly Essential Expenses (₹)
              </label>
              <input
                type="number"
                min="0"
                value={finProfile.monthlyEssentialExpenses || 0}
                onChange={(e) => setFinProfile({ ...finProfile, monthlyEssentialExpenses: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#49362E] uppercase tracking-wider mb-1">
                Monthly Discretionary Expenses (₹)
              </label>
              <input
                type="number"
                min="0"
                value={finProfile.monthlyDiscretionaryExpenses || 0}
                onChange={(e) => setFinProfile({ ...finProfile, monthlyDiscretionaryExpenses: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#49362E] uppercase tracking-wider mb-1">
                Current Savings Reserve (₹)
              </label>
              <input
                type="number"
                min="0"
                value={finProfile.currentSavings || 0}
                onChange={(e) => setFinProfile({ ...finProfile, currentSavings: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#49362E] uppercase tracking-wider mb-1">
                Other Recurring Income (₹)
              </label>
              <input
                type="number"
                min="0"
                value={finProfile.otherRecurringIncome || 0}
                onChange={(e) => setFinProfile({ ...finProfile, otherRecurringIncome: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#49362E] uppercase tracking-wider mb-1">
                Monthly Debt Repayments (₹)
              </label>
              <input
                type="number"
                min="0"
                value={finProfile.monthlyDebtRepayments || 0}
                onChange={(e) => setFinProfile({ ...finProfile, monthlyDebtRepayments: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#49362E] uppercase tracking-wider mb-1">
                Available Startup Budget (₹)
              </label>
              <input
                type="number"
                min="0"
                value={finProfile.availableStartupBudget || 0}
                onChange={(e) => setFinProfile({ ...finProfile, availableStartupBudget: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E]"
              />
            </div>

            <div className="sm:col-span-2 p-3 rounded-xl bg-[#F6E9D8] border border-[#E5D8CB] flex items-center gap-2.5 text-xs">
              <input
                type="checkbox"
                id="settingsDebtIncluded"
                checked={Boolean(finProfile.debtIncludedInExpenses)}
                onChange={(e) => setFinProfile({ ...finProfile, debtIncludedInExpenses: e.target.checked })}
                className="w-4 h-4 accent-[#C74634]"
              />
              <label htmlFor="settingsDebtIncluded" className="text-[#49362E] font-medium cursor-pointer">
                Debt repayments are already included in monthly essential or discretionary expenses above
              </label>
            </div>
          </div>
        </div>

        {/* Brand Theme & Privacy Preferences */}
        <div className="bg-[#FFF9F1] rounded-3xl p-6 sm:p-8 border border-[#E5D8CB] shadow-soft space-y-4">
          <h2 className="font-display text-xl font-bold text-[#49362E] flex items-center gap-2">
            <Palette className="w-5 h-5 text-[#C74634]" />
            Appearance & Privacy Controls
          </h2>
          <p className="text-xs text-[#79675E]">
            FinPath defaults to the signature Terracotta-Red & Warm-Cream palette designed for a warm, human, and professional fintech feel.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-bold text-[#49362E] uppercase tracking-wider mb-1">
                Theme Preference
              </label>
              <select
                value={settings.theme || 'terracotta-warm'}
                onChange={(e) => setSettings({ ...settings, theme: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D8CB] bg-white text-xs text-[#49362E]"
              >
                <option value="terracotta-warm">Signature Terracotta Warm (Default)</option>
                <option value="terracotta-ivory">High-Contrast Warm Ivory</option>
                <option value="sage-calm">Balanced Sage & Cream Accent</option>
              </select>
            </div>

            <div className="flex flex-col justify-center gap-2.5 text-xs">
              <label className="flex items-center gap-2 cursor-pointer text-[#49362E] font-medium">
                <input
                  type="checkbox"
                  checked={settings.emailNotifications}
                  onChange={(e) => setSettings({ ...settings, emailNotifications: e.target.checked })}
                  className="w-4 h-4 accent-[#C74634]"
                />
                Milestone reminder notifications
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-[#49362E] font-medium">
                <input
                  type="checkbox"
                  checked={settings.privacyMode}
                  onChange={(e) => setSettings({ ...settings, privacyMode: e.target.checked })}
                  className="w-4 h-4 accent-[#C74634]"
                />
                Privacy mode (hide non-essential community metrics)
              </label>
            </div>
          </div>
        </div>

        {/* Save button */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full font-semibold text-xs text-white bg-[#C74634] hover:bg-[#9E3529] shadow-xs"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Privacy, Export, and Delete Section */}
      <div className="pt-6 border-t border-[#E5D8CB] space-y-4">
        <h2 className="font-display text-xl font-bold text-[#49362E] flex items-center gap-2">
          <Shield className="w-5 h-5 text-[#356B4B]" />
          Data Ownership & Privacy
        </h2>

        <div className="flex flex-col sm:flex-row items-center justify-between p-4 rounded-2xl bg-[#FFF9F1] border border-[#E5D8CB] gap-3">
          <div>
            <div className="text-xs font-bold text-[#49362E]">Export All Personal Records</div>
            <div className="text-[11px] text-[#79675E]">Download your complete financial profile, transactions, and roadmaps in JSON format.</div>
          </div>
          <button
            type="button"
            onClick={handleExportData}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full font-semibold text-xs text-[#49362E] bg-white border border-[#E5D8CB] hover:bg-[#F4E2D9]"
          >
            <Download className="w-3.5 h-3.5 text-[#79675E]" /> Export Data
          </button>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between p-4 rounded-2xl bg-[#FFF9F1] border border-[#C74634]/30 gap-3">
          <div>
            <div className="text-xs font-bold text-[#9E3529]">Permanently Delete Account</div>
            <div className="text-[11px] text-[#79675E]">Erase all your goals, transaction history, profile data, and validation notes.</div>
          </div>
          <button
            type="button"
            onClick={() => setDeleteModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full font-semibold text-xs text-white bg-[#9E3529] hover:bg-[#C74634]"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete Account
          </button>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title="Permanently Delete Account?"
        maxWidth="sm"
      >
        <div className="space-y-4 text-left">
          <p className="text-xs text-[#79675E] leading-relaxed">
            This action cannot be undone. All your saved financial goals, roadmaps, customer interviews, and transactions will be immediately purged.
          </p>
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              onClick={() => setDeleteModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-[#79675E]"
            >
              Cancel
            </button>
            <button
              onClick={handleDeleteAccount}
              disabled={deleting}
              className="px-4 py-2 rounded-full font-semibold text-xs text-white bg-[#9E3529]"
            >
              {deleting ? 'Deleting...' : 'Yes, Delete Everything'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
