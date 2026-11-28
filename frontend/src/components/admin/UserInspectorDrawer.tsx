import { useEffect, useState } from 'react';
import { SlidersHorizontal, Trash2, UserCog, X } from 'lucide-react';
import type {
  AdminUserRecord,
  UserInspectorData,
  UserPermissions,
  UserStatus,
} from '../../features/auth/types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import {
  formatDateTime,
  formatLastVisit,
  summarizeUserAgent,
} from './adminFormatters';

const PERMISSION_META: ReadonlyArray<{
  key: keyof UserPermissions;
  label: string;
  description: string;
}> = [
  {
    key: 'canAccessPortal',
    label: 'Portal & Session Access',
    description: 'Allow user to sign in and keep active workspace sessions.',
  },
  {
    key: 'canSubmitInquiries',
    label: 'Submit Service Inquiries',
    description: 'Allow user to submit new scoped inquiries.',
  },
  {
    key: 'canManageUsers',
    label: 'Manage Users & Roles (Admin)',
    description: 'Promote/demote admins, suspend accounts, and edit DB records.',
  },
  {
    key: 'canManageInquiries',
    label: 'Manage All Inquiries (Admin)',
    description: 'View, update statuses, and remove submitted inquiries.',
  },
  {
    key: 'canViewActivityLogs',
    label: 'Monitor User Activity Logs (Admin)',
    description: 'Inspect live telemetry, routes, IPs, and user audit timelines.',
  },
  {
    key: 'canExportData',
    label: 'Export CSV Reports (Admin)',
    description: 'Download user, inquiry, and activity logs as CSV files.',
  },
];

interface UserInspectorDrawerProps {
  data: UserInspectorData;
  currentAdminId: string;
  canManageUsers: boolean;
  busyUserId: string | null;
  onClose: () => void;
  onToggleRole: (user: AdminUserRecord) => Promise<void>;
  onSaveAccess: (payload: {
    status: UserStatus;
    permissions: UserPermissions;
    adminNotes: string;
  }) => Promise<void>;
  onSaveProfile: (payload: {
    fullName: string;
    workEmail: string;
    companyName: string;
    phoneNumber: string;
    jobTitle: string;
    newPassword?: string;
  }) => Promise<void>;
  onDeleteUser: (user: AdminUserRecord) => Promise<void>;
}

export function UserInspectorDrawer({
  data,
  currentAdminId,
  canManageUsers,
  busyUserId,
  onClose,
  onToggleRole,
  onSaveAccess,
  onSaveProfile,
  onDeleteUser,
}: UserInspectorDrawerProps) {
  const [editStatus, setEditStatus] = useState<UserStatus>(data.user.status ?? 'active');
  const [editPermissions, setEditPermissions] = useState<UserPermissions>(data.user.permissions);
  const [editNotes, setEditNotes] = useState(data.user.adminNotes ?? '');

  const [fullName, setFullName] = useState(data.user.fullName);
  const [workEmail, setWorkEmail] = useState(data.user.workEmail);
  const [companyName, setCompanyName] = useState(data.user.companyName);
  const [phoneNumber, setPhoneNumber] = useState(data.user.phoneNumber);
  const [jobTitle, setJobTitle] = useState(data.user.jobTitle);
  const [newPassword, setNewPassword] = useState('');

  const [isSavingAccess, setIsSavingAccess] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState(false);

  useEffect(() => {
    setEditStatus(data.user.status ?? 'active');
    setEditPermissions(data.user.permissions);
    setEditNotes(data.user.adminNotes ?? '');
    setFullName(data.user.fullName);
    setWorkEmail(data.user.workEmail);
    setCompanyName(data.user.companyName);
    setPhoneNumber(data.user.phoneNumber);
    setJobTitle(data.user.jobTitle);
    setNewPassword('');
    setConfirmDeleteUser(false);
  }, [data]);

  const isSelf = data.user.id === currentAdminId;

  return (
    <div
      className="admin-drawer-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        className="admin-drawer-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="inspector-heading"
      >
        <div className="admin-drawer-header">
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
              <Badge tone={data.user.role === 'admin' ? 'info' : 'neutral'}>
                {data.user.role}
              </Badge>
              <Badge tone={editStatus === 'suspended' ? 'error' : 'success'}>
                {editStatus}
              </Badge>
            </div>
            <h2 id="inspector-heading" className="heading-card">
              {data.user.fullName}
            </h2>
            <p className="text-caption" style={{ margin: '4px 0 0' }}>
              {data.user.workEmail} · {data.user.phoneNumber}
            </p>
          </div>
          <button
            type="button"
            className="mobile-nav-close"
            aria-label="Close user inspector"
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="admin-drawer-body">
          <div className="admin-drawer-section">
            <h3 className="admin-drawer-section-title">Session &amp; Device Footprint</h3>
            <div
              className="admin-user-details"
              style={{ padding: 0, border: 0, background: 'transparent' }}
            >
              <div className="admin-detail-item">
                <span className="admin-detail-label">Last Visit</span>
                <span className="admin-detail-value">
                  {formatLastVisit(data.user.lastVisitAt)}
                </span>
              </div>
              <div className="admin-detail-item">
                <span className="admin-detail-label">Total Visits</span>
                <span className="admin-detail-value">{data.user.visitCount ?? 0} sessions</span>
              </div>
              <div className="admin-detail-item">
                <span className="admin-detail-label">Last Route</span>
                <span className="admin-detail-value">{data.user.lastPath ?? '/'}</span>
              </div>
              <div className="admin-detail-item">
                <span className="admin-detail-label">IP &amp; Browser</span>
                <span className="admin-detail-value">
                  {data.user.lastIp ?? 'Unknown'} · {summarizeUserAgent(data.user.lastUserAgent)}
                </span>
              </div>
            </div>
          </div>

          {canManageUsers ? (
            <div className="admin-drawer-section">
              <h3 className="admin-drawer-section-title">
                <UserCog
                  size={12}
                  style={{ display: 'inline', marginRight: 5 }}
                  aria-hidden="true"
                />
                Edit Profile &amp; Credentials
              </h3>

              <div className="admin-profile-form-grid">
                <div className="field-group">
                  <label htmlFor="insp-name" className="admin-detail-label">
                    Full Name
                  </label>
                  <input
                    id="insp-name"
                    type="text"
                    className="admin-compact-input"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="insp-email" className="admin-detail-label">
                    Work Email
                  </label>
                  <input
                    id="insp-email"
                    type="email"
                    className="admin-compact-input"
                    value={workEmail}
                    onChange={(e) => setWorkEmail(e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="insp-phone" className="admin-detail-label">
                    Contact Number
                  </label>
                  <input
                    id="insp-phone"
                    type="text"
                    className="admin-compact-input"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="insp-company" className="admin-detail-label">
                    Company
                  </label>
                  <input
                    id="insp-company"
                    type="text"
                    className="admin-compact-input"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="insp-title" className="admin-detail-label">
                    Job Title
                  </label>
                  <input
                    id="insp-title"
                    type="text"
                    className="admin-compact-input"
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="insp-pass" className="admin-detail-label">
                    Reset Password (optional)
                  </label>
                  <input
                    id="insp-pass"
                    type="password"
                    className="admin-compact-input"
                    placeholder="Leave blank to keep"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isSavingProfile}
                  onClick={async () => {
                    setIsSavingProfile(true);
                    try {
                      await onSaveProfile({
                        fullName,
                        workEmail,
                        companyName,
                        phoneNumber,
                        jobTitle,
                        newPassword: newPassword.trim() || undefined,
                      });
                      setNewPassword('');
                    } finally {
                      setIsSavingProfile(false);
                    }
                  }}
                >
                  {isSavingProfile ? 'Updating Profile...' : 'Save Profile Changes'}
                </Button>
              </div>
            </div>
          ) : null}

          {canManageUsers ? (
            <div className="admin-drawer-section">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <h3 className="admin-drawer-section-title">
                  <SlidersHorizontal
                    size={12}
                    style={{ display: 'inline', marginRight: 5 }}
                    aria-hidden="true"
                  />
                  Full Access Control
                </h3>
                {!isSelf ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void onToggleRole(data.user)}
                    disabled={busyUserId === data.user.id}
                  >
                    {data.user.role === 'admin' ? 'Revoke Admin Role' : 'Promote to Admin'}
                  </Button>
                ) : null}
              </div>

              {!isSelf ? (
                <div className="admin-filter-pills" role="group" aria-label="Account status">
                  {(['active', 'suspended'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={`admin-filter-pill ${editStatus === st ? 'is-active' : ''}`}
                      onClick={() => setEditStatus(st)}
                    >
                      Status: {st}
                    </button>
                  ))}
                </div>
              ) : null}

              <div className="admin-perms-grid">
                {PERMISSION_META.map((perm) => {
                  const disabled = isSelf && perm.key === 'canManageUsers';
                  return (
                    <label key={perm.key} className="admin-perm-toggle">
                      <input
                        type="checkbox"
                        checked={Boolean(editPermissions[perm.key])}
                        disabled={disabled}
                        onChange={(e) =>
                          setEditPermissions((prev) => ({
                            ...prev,
                            [perm.key]: e.target.checked,
                          }))
                        }
                      />
                      <span>
                        <span className="admin-perm-title">{perm.label}</span>
                        <span className="admin-perm-desc">{perm.description}</span>
                      </span>
                    </label>
                  );
                })}
              </div>

              <div>
                <label
                  htmlFor="admin-user-notes"
                  className="admin-detail-label"
                  style={{ marginBottom: 6 }}
                >
                  Internal Admin Notes
                </label>
                <textarea
                  id="admin-user-notes"
                  className="admin-notes-textarea"
                  placeholder="Add governance notes, verification remarks, or restriction reason..."
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                />
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <Button
                  variant="primary"
                  size="sm"
                  disabled={isSavingAccess}
                  onClick={async () => {
                    setIsSavingAccess(true);
                    try {
                      await onSaveAccess({
                        status: editStatus,
                        permissions: editPermissions,
                        adminNotes: editNotes,
                      });
                    } finally {
                      setIsSavingAccess(false);
                    }
                  }}
                >
                  {isSavingAccess ? 'Saving...' : 'Save Access Control'}
                </Button>

                {!isSelf ? (
                  confirmDeleteUser ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busyUserId === data.user.id}
                      onClick={() => void onDeleteUser(data.user)}
                    >
                      Confirm Delete Account
                    </Button>
                  ) : (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmDeleteUser(true)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      <span>Delete Account</span>
                    </Button>
                  )
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="admin-drawer-section">
            <h3 className="admin-drawer-section-title">
              Tracked User Activity ({data.activities.length})
            </h3>
            {data.activities.length > 0 ? (
              <div className="admin-timeline-list">
                {data.activities.map((act) => (
                  <div key={act.id} className="admin-timeline-item">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 8,
                        flexWrap: 'wrap',
                      }}
                    >
                      <span style={{ fontSize: 'var(--font-size-xs)', fontWeight: 700 }}>
                        {act.summary}
                      </span>
                      <span className="text-caption" style={{ fontSize: 11 }}>
                        {formatDateTime(act.createdAt)}
                      </span>
                    </div>
                    <span className="text-caption" style={{ fontSize: 11 }}>
                      {act.category} · {act.eventType} · {act.path}
                      {act.ipAddress ? ` · ${act.ipAddress}` : ''}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-caption" style={{ margin: 0 }}>
                No tracked activities recorded for this user yet.
              </p>
            )}
          </div>

          <div className="admin-drawer-section">
            <h3 className="admin-drawer-section-title">
              Submitted Inquiries ({data.inquiries.length})
            </h3>
            {data.inquiries.length > 0 ? (
              <div className="admin-timeline-list">
                {data.inquiries.map((inq) => (
                  <div key={inq.id} className="admin-timeline-item">
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 'var(--font-size-xs)', fontWeight: 700 }}>
                        {inq.serviceName} · {inq.companyName}
                      </span>
                      <Badge tone="neutral">{inq.status}</Badge>
                    </div>
                    <span className="text-caption" style={{ fontSize: 11 }}>
                      {inq.serviceSlug ? `Slug: ${inq.serviceSlug} · ` : ''}
                      {formatDateTime(inq.createdAt)}
                    </span>
                    <p className="text-caption" style={{ margin: 0 }}>
                      {inq.message}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-caption" style={{ margin: 0 }}>
                No inquiries submitted by this user yet.
              </p>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
