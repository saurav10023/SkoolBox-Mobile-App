// src/admin/UsersTab.jsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertCircle,
  Ban,
  ChevronDown,
  Eye,
  EyeOff,
  Receipt,
  RefreshCw,
  Search,
  SearchX,
  ShieldCheck,
  ShieldOff,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react-native';
import API, { getErrorMessage } from '@/api/axios';
import Pulse from '@/components/Pulse';
import ConfirmModal from './ConfirmModal';
import UserOrdersModal from './UserOrdersModal';

const TONES = {
  teal: { border: '#99F6E4', text: '#0D9488' },
  orange: { border: '#FED7AA', text: '#EA580C' },
  green: { border: '#BBF7D0', text: '#16A34A' },
  purple: { border: '#E9D5FF', text: '#9333EA' },
  indigo: { border: '#C7D2FE', text: '#4F46E5' },
  blue: { border: '#BFDBFE', text: '#2563EB' },
  red: { border: '#FECACA', text: '#EF4444' },
};

const ActionBtn = ({ icon, label, tone, onClick, disabled }) => {
  const pal = TONES[tone] || TONES.blue;
  return (
    <Pressable
      onPress={onClick}
      disabled={disabled}
      style={[
        styles.actionBtn,
        { borderColor: pal.border },
        disabled && styles.disabled,
      ]}
    >
      {icon}
      <Text style={[styles.actionBtnText, { color: pal.text }]}>{label}</Text>
    </Pressable>
  );
};

export default function UsersTab({ showToast }) {
  const insets = useSafeAreaInsets();
  const [regularUsers, setRegularUsers] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('users');
  const [actionId, setActionId] = useState(null);
  const [toggleAdminId, setToggleAdminId] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [resetModal, setResetModal] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  const [ordersModalUser, setOrdersModalUser] = useState(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [showCreatePass, setShowCreatePass] = useState(false);
  const [createData, setCreateData] = useState({
    username: '',
    password: '',
    mobileNumber: '',
    email: '',
    role: 'user',
  });
  const [createError, setCreateError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [searchTotal, setSearchTotal] = useState(0);
  const [openMenuId, setOpenMenuId] = useState(null);

  const isMobileValid = /^[0-9]{10}$/.test(createData.mobileNumber);
  const isSearching = searchQuery.trim().length > 0;

  const fetchAll = useCallback(async () => {
    try {
      const [usersRes, adminsRes] = await Promise.all([
        API.get('/api/v1/users/admin/users'),
        API.get('/api/v1/users/admin/admins'),
      ]);
      setRegularUsers(usersRes.data.data || []);
      setAdmins(adminsRes.data.data || []);
    } catch {
      showToast('Failed to fetch users', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults(null);
      setSearching(false);
      return;
    }
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await API.get('/api/v1/admin/usersearch', {
          params: {
            query: trimmed,
            role: view === 'users' ? 'user' : 'admin',
            limit: 30,
          },
        });
        setSearchResults(res.data.data.users || []);
        setSearchTotal(res.data.data.pagination?.total ?? 0);
      } catch {
        showToast('Search failed', 'error');
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [searchQuery, view, showToast]);

  const updateBoth = (userId, patch) => {
    setRegularUsers(prev => prev.map(u => (u._id === userId ? { ...u, ...patch } : u)));
    setAdmins(prev => prev.map(u => (u._id === userId ? { ...u, ...patch } : u)));
    setSearchResults(prev =>
      prev ? prev.map(u => (u._id === userId ? { ...u, ...patch } : u)) : prev,
    );
  };

  const handleToggleBlock = async userId => {
    setActionId(userId);
    try {
      const res = await API.patch(`/api/v1/users/admin/users/${userId}/block`);
      updateBoth(userId, { isBlocked: res.data.data.isBlocked });
      showToast(`User ${res.data.data.isBlocked ? 'blocked' : 'unblocked'}`, 'success');
    } catch {
      showToast('Failed to update user', 'error');
    } finally {
      setActionId(null);
    }
  };

  const handleToggleAdmin = async userId => {
    setToggleAdminId(userId);
    try {
      const res = await API.patch(`/api/v1/users/admin/toggle/${userId}`);
      const newRole = res.data.data.role;

      if (searchResults) {
        setSearchResults(prev =>
          prev.map(u => (u._id === userId ? { ...u, role: newRole } : u)),
        );
      } else if (newRole === 'admin') {
        setRegularUsers(prev => {
          const user = prev.find(u => u._id === userId);
          if (user) setAdmins(a => [{ ...user, role: 'admin' }, ...a]);
          return prev.filter(u => u._id !== userId);
        });
      } else {
        setAdmins(prev => {
          const user = prev.find(u => u._id === userId);
          if (user) setRegularUsers(a => [{ ...user, role: 'user' }, ...a]);
          return prev.filter(u => u._id !== userId);
        });
      }

      showToast(
        `User ${newRole === 'admin' ? 'promoted to admin' : 'demoted to user'}`,
        'success',
      );
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to update role'), 'error');
    } finally {
      setToggleAdminId(null);
    }
  };

  const handleDelete = async userId => {
    try {
      await API.delete(`/api/v1/users/admin/users/${userId}`);
      setRegularUsers(prev => prev.filter(u => u._id !== userId));
      setAdmins(prev => prev.filter(u => u._id !== userId));
      setSearchResults(prev => (prev ? prev.filter(u => u._id !== userId) : prev));
      showToast('User deleted', 'success');
    } catch {
      showToast('Failed to delete user', 'error');
    } finally {
      setConfirm(null);
    }
  };

  const handleResetPassword = async () => {
    if (!newPassword) {
      showToast('Enter a new password', 'error');
      return;
    }
    try {
      await API.patch(`/api/v1/users/admin/users/${resetModal}/reset-password`, {
        newPassword,
      });
      showToast('Password reset successfully', 'success');
      setResetModal(null);
      setNewPassword('');
    } catch {
      showToast('Failed to reset password', 'error');
    }
  };

  const handleCreateUser = async () => {
    if (!createData.username || !createData.password || !createData.mobileNumber) {
      setCreateError('Username, password and mobile number are required');
      return;
    }
    if (!isMobileValid) {
      setCreateError('Enter a valid 10-digit mobile number');
      return;
    }
    if (createData.password.length < 6) {
      setCreateError('Password must be at least 6 characters');
      return;
    }

    setCreating(true);
    setCreateError('');
    try {
      const res = await API.post('/api/v1/users/admin/create-user', createData);
      const newUser = res.data.data;
      if (newUser.role === 'admin') setAdmins(prev => [newUser, ...prev]);
      else setRegularUsers(prev => [newUser, ...prev]);
      showToast('User created successfully', 'success');
      setShowCreateForm(false);
      setCreateData({
        username: '',
        password: '',
        mobileNumber: '',
        email: '',
        role: 'user',
      });
      setView(newUser.role === 'admin' ? 'admins' : 'users');
    } catch (err) {
      setCreateError(getErrorMessage(err, 'Failed to create user'));
    } finally {
      setCreating(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.sectionGap}>
        {[1, 2, 3, 4].map(i => (
          <Pulse key={i} style={{ height: 84, borderRadius: 18 }} />
        ))}
      </View>
    );
  }

  const currentList = view === 'users' ? regularUsers : admins;
  const displayList = isSearching ? searchResults || [] : currentList;

  return (
    <View style={styles.sectionGap}>
      {/* Header row */}
      <View style={styles.headerRow}>
        <View style={styles.segTrack}>
          <Pressable
            onPress={() => setView('users')}
            style={[styles.segBtn, view === 'users' && styles.segBtnActive]}
          >
            <Users size={14} color={view === 'users' ? '#1D4ED8' : '#9CA3AF'} />
            <Text style={[styles.segText, view === 'users' && { color: '#1D4ED8' }]}>
              Users
            </Text>
            <View
              style={[
                styles.segCount,
                { backgroundColor: view === 'users' ? '#DBEAFE' : '#E5E7EB' },
              ]}
            >
              <Text
                style={[
                  styles.segCountText,
                  { color: view === 'users' ? '#2563EB' : '#6B7280' },
                ]}
              >
                {regularUsers.length}
              </Text>
            </View>
          </Pressable>

          <Pressable
            onPress={() => setView('admins')}
            style={[styles.segBtn, view === 'admins' && styles.segBtnActive]}
          >
            <ShieldCheck size={14} color={view === 'admins' ? '#7E22CE' : '#9CA3AF'} />
            <Text style={[styles.segText, view === 'admins' && { color: '#7E22CE' }]}>
              Admins
            </Text>
            <View
              style={[
                styles.segCount,
                { backgroundColor: view === 'admins' ? '#F3E8FF' : '#E5E7EB' },
              ]}
            >
              <Text
                style={[
                  styles.segCountText,
                  { color: view === 'admins' ? '#9333EA' : '#6B7280' },
                ]}
              >
                {admins.length}
              </Text>
            </View>
          </Pressable>
        </View>

        <Pressable
          onPress={() => {
            setShowCreateForm(s => !s);
            setCreateError('');
          }}
          style={[styles.createToggleBtn, showCreateForm && styles.createToggleCancel]}
        >
          {showCreateForm ? (
            <>
              <X size={14} color="#4B5563" />
              <Text style={styles.createToggleCancelText}>Cancel</Text>
            </>
          ) : (
            <>
              <UserPlus size={14} color="#fff" />
              <Text style={styles.createToggleText}>Create user</Text>
            </>
          )}
        </Pressable>
      </View>

      {/* Search Bar */}
      <View>
        <View style={styles.searchWrap}>
          {searching ? (
            <ActivityIndicator size="small" color="#2563EB" />
          ) : (
            <Search size={16} color="#9CA3AF" />
          )}
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={`Search ${view === 'users' ? 'users' : 'admins'} by name, email, or mobile...`}
            placeholderTextColor="#9CA3AF"
            style={styles.searchInput}
          />
          {!!searchQuery && (
            <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
              <X size={16} color="#9CA3AF" />
            </Pressable>
          )}
        </View>
        {isSearching && !searching && (
          <Text style={styles.searchCount}>
            {searchTotal === 0
              ? 'No matches found'
              : `${searchTotal} match${searchTotal === 1 ? '' : 'es'} found`}
          </Text>
        )}
      </View>

      {/* Create User Form */}
      {showCreateForm && (
        <View style={styles.createCard}>
          <View style={styles.createHead}>
            <View style={styles.createIconChip}>
              <UserPlus size={15} color="#1D4ED8" />
            </View>
            <View>
              <Text style={styles.createTitle}>Create new user</Text>
              <Text style={styles.createSub}>No OTP required — admin creates directly</Text>
            </View>
          </View>

          {!!createError && (
            <View style={styles.errorAlert}>
              <AlertCircle size={13} color="#B91C1C" />
              <Text style={styles.errorAlertText}>{createError}</Text>
            </View>
          )}

          <Text style={styles.label}>Username *</Text>
          <TextInput
            placeholder="e.g. john_doe"
            placeholderTextColor="#9CA3AF"
            autoCapitalize="none"
            value={createData.username}
            onChangeText={username => setCreateData(prev => ({ ...prev, username }))}
            style={styles.input}
          />

          <Text style={styles.label}>Mobile number *</Text>
          <TextInput
            keyboardType="phone-pad"
            maxLength={10}
            placeholder="10-digit number"
            placeholderTextColor="#9CA3AF"
            value={createData.mobileNumber}
            onChangeText={t =>
              setCreateData(prev => ({ ...prev, mobileNumber: t.replace(/\D/g, '') }))
            }
            style={[
              styles.input,
              createData.mobileNumber && !isMobileValid && styles.inputError,
            ]}
          />
          {!!createData.mobileNumber && (
            <Text
              style={[
                styles.hint,
                { color: isMobileValid ? '#16A34A' : '#9CA3AF' },
              ]}
            >
              {createData.mobileNumber.length}/10 {isMobileValid ? '✓' : ''}
            </Text>
          )}

          <Text style={styles.label}>Password *</Text>
          <View style={styles.passRow}>
            <TextInput
              secureTextEntry={!showCreatePass}
              placeholder="Min. 6 characters"
              placeholderTextColor="#9CA3AF"
              autoCapitalize="none"
              value={createData.password}
              onChangeText={password => setCreateData(prev => ({ ...prev, password }))}
              style={[styles.input, styles.passInput]}
            />
            <Pressable
              onPress={() => setShowCreatePass(s => !s)}
              style={styles.eyeBtn}
              hitSlop={8}
            >
              {showCreatePass ? (
                <EyeOff size={14} color="#9CA3AF" />
              ) : (
                <Eye size={14} color="#9CA3AF" />
              )}
            </Pressable>
          </View>
          {!!createData.password && (
            <Text
              style={[
                styles.hint,
                { color: createData.password.length >= 6 ? '#16A34A' : '#9CA3AF' },
              ]}
            >
              {createData.password.length >= 6
                ? 'Strong enough ✓'
                : `${createData.password.length}/6 minimum`}
            </Text>
          )}

          <Text style={styles.label}>Email (optional)</Text>
          <TextInput
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="user@email.com"
            placeholderTextColor="#9CA3AF"
            value={createData.email}
            onChangeText={email => setCreateData(prev => ({ ...prev, email }))}
            style={styles.input}
          />

          <Text style={styles.label}>Role</Text>
          <View style={styles.roleRow}>
            {['user', 'admin'].map(r => {
              const active = createData.role === r;
              return (
                <Pressable
                  key={r}
                  onPress={() => setCreateData(prev => ({ ...prev, role: r }))}
                  style={[
                    styles.roleBtn,
                    active &&
                      (r === 'admin' ? styles.roleBtnAdmin : styles.roleBtnUser),
                  ]}
                >
                  {r === 'admin' ? (
                    <ShieldCheck size={13} color={active ? '#7E22CE' : '#6B7280'} />
                  ) : (
                    <Users size={13} color={active ? '#1D4ED8' : '#6B7280'} />
                  )}
                  <Text
                    style={[
                      styles.roleText,
                      active && { color: r === 'admin' ? '#7E22CE' : '#1D4ED8' },
                    ]}
                  >
                    {r}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            onPress={handleCreateUser}
            disabled={creating}
            style={[styles.submitBtn, creating && styles.disabled]}
          >
            {creating ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <UserPlus size={14} color="#fff" />
            )}
            <Text style={styles.submitText}>
              {creating ? 'Creating...' : 'Create user'}
            </Text>
          </Pressable>
        </View>
      )}

      {/* User List */}
      {isSearching && searching ? (
        <View style={styles.sectionGap}>
          {[1, 2].map(i => (
            <Pulse key={i} style={{ height: 84, borderRadius: 18 }} />
          ))}
        </View>
      ) : displayList.length === 0 ? (
        <View style={styles.emptyCard}>
          {isSearching ? (
            <SearchX size={28} color="#CBD5E1" />
          ) : view === 'admins' ? (
            <ShieldCheck size={28} color="#CBD5E1" />
          ) : (
            <Users size={28} color="#CBD5E1" />
          )}
          <Text style={styles.emptyText}>
            {isSearching
              ? 'No matches for your search'
              : view === 'admins'
                ? 'No admins yet'
                : 'No users yet'}
          </Text>
        </View>
      ) : (
        <View style={styles.sectionGap}>
          {displayList.map(user => {
            const menuOpen = openMenuId === user._id;
            return (
              <View key={user._id} style={styles.userCard}>
                <View style={styles.userTop}>
                  <View style={styles.userLeft}>
                    {user.avatar ? (
                      <Image source={{ uri: user.avatar }} style={styles.avatar} />
                    ) : (
                      <View style={[styles.avatar, styles.avatarFallback]}>
                        <Users size={18} color="#2563EB" />
                      </View>
                    )}
                    <View style={styles.flex1}>
                      <Text style={styles.username} numberOfLines={1}>
                        {user.username}
                      </Text>
                      <Text style={styles.userSub} numberOfLines={1}>
                        {user.mobileNumber}
                      </Text>
                      <Text style={styles.userSub} numberOfLines={1}>
                        {user.email || 'No email'}
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    onPress={() => setOpenMenuId(menuOpen ? null : user._id)}
                    style={styles.menuBtn}
                    accessibilityLabel="Actions"
                  >
                    <ChevronDown
                      size={16}
                      color="#6B7280"
                      style={menuOpen ? { transform: [{ rotate: '180deg' }] } : undefined}
                    />
                  </Pressable>
                </View>

                <View style={styles.badgesRow}>
                  <View
                    style={[
                      styles.badge,
                      {
                        backgroundColor:
                          user.role === 'admin' ? '#F3E8FF' : '#F3F4F6',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.badgeText,
                        { color: user.role === 'admin' ? '#7E22CE' : '#6B7280' },
                      ]}
                    >
                      {user.role === 'admin' ? 'Admin' : 'User'}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.badge,
                      { backgroundColor: user.isBlocked ? '#FEE2E2' : '#DCFCE7' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.badgeText,
                        { color: user.isBlocked ? '#DC2626' : '#15803D' },
                      ]}
                    >
                      {user.isBlocked ? 'Blocked' : 'Active'}
                    </Text>
                  </View>
                  <Text style={styles.joinedText}>
                    Joined {new Date(user.createdAt).toLocaleDateString('en-IN')}
                  </Text>
                </View>

                {menuOpen && (
                  <View style={styles.actionsWrap}>
                    <ActionBtn
                      icon={<Receipt size={13} color="#0D9488" />}
                      label="View orders"
                      tone="teal"
                      onClick={() => {
                        setOrdersModalUser(user);
                        setOpenMenuId(null);
                      }}
                    />
                    <ActionBtn
                      icon={
                        actionId === user._id ? (
                          <ActivityIndicator size="small" color="#EA580C" />
                        ) : (
                          <Ban size={13} color={user.isBlocked ? '#16A34A' : '#EA580C'} />
                        )
                      }
                      label={user.isBlocked ? 'Unblock' : 'Block'}
                      tone={user.isBlocked ? 'green' : 'orange'}
                      disabled={actionId === user._id}
                      onClick={() => {
                        handleToggleBlock(user._id);
                        setOpenMenuId(null);
                      }}
                    />
                    <ActionBtn
                      icon={
                        toggleAdminId === user._id ? (
                          <ActivityIndicator size="small" color="#4F46E5" />
                        ) : user.role === 'admin' ? (
                          <ShieldOff size={13} color="#9333EA" />
                        ) : (
                          <ShieldCheck size={13} color="#4F46E5" />
                        )
                      }
                      label={user.role === 'admin' ? 'Revoke admin' : 'Make admin'}
                      tone={user.role === 'admin' ? 'purple' : 'indigo'}
                      disabled={toggleAdminId === user._id}
                      onClick={() => {
                        handleToggleAdmin(user._id);
                        setOpenMenuId(null);
                      }}
                    />
                    <ActionBtn
                      icon={<RefreshCw size={13} color="#2563EB" />}
                      label="Reset password"
                      tone="blue"
                      onClick={() => {
                        setResetModal(user._id);
                        setOpenMenuId(null);
                      }}
                    />
                    <ActionBtn
                      icon={<Trash2 size={13} color="#EF4444" />}
                      label="Delete"
                      tone="red"
                      onClick={() => {
                        setConfirm(user._id);
                        setOpenMenuId(null);
                      }}
                    />
                  </View>
                )}
              </View>
            );
          })}
        </View>
      )}

      {/* Reset Password Modal */}
      <Modal
        visible={!!resetModal}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => {
          setResetModal(null);
          setNewPassword('');
        }}
      >
        <KeyboardAvoidingView
          behavior="padding"
          style={[styles.modalBackdrop, { paddingBottom: Math.max(insets.bottom, 16) }]}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Reset password</Text>
            <View style={styles.passRow}>
              <TextInput
                secureTextEntry={!showPass}
                placeholder="New password"
                placeholderTextColor="#9CA3AF"
                autoCapitalize="none"
                value={newPassword}
                onChangeText={setNewPassword}
                style={[styles.input, styles.passInput]}
              />
              <Pressable
                onPress={() => setShowPass(s => !s)}
                style={styles.eyeBtn}
                hitSlop={8}
              >
                {showPass ? (
                  <EyeOff size={15} color="#9CA3AF" />
                ) : (
                  <Eye size={15} color="#9CA3AF" />
                )}
              </Pressable>
            </View>
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => {
                  setResetModal(null);
                  setNewPassword('');
                }}
                style={styles.modalCancelBtn}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable onPress={handleResetPassword} style={styles.modalSaveBtn}>
                <Text style={styles.modalSaveText}>Reset</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {confirm && (
        <ConfirmModal
          message="Delete this user permanently?"
          onConfirm={() => handleDelete(confirm)}
          onCancel={() => setConfirm(null)}
        />
      )}

      {ordersModalUser && (
        <UserOrdersModal
          user={ordersModalUser}
          onClose={() => setOrdersModalUser(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  sectionGap: { gap: 12 },
  disabled: { opacity: 0.5 },

  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  segTrack: {
    flex: 1,
    minWidth: 200,
    flexDirection: 'row',
    padding: 4,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
    gap: 4,
  },
  segBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 10,
  },
  segBtnActive: { backgroundColor: '#FFFFFF' },
  segText: { fontSize: 13, fontWeight: '700', color: '#9CA3AF' },
  segCount: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 999 },
  segCountText: { fontSize: 10, fontWeight: '800' },

  createToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#2563EB',
  },
  createToggleCancel: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EDFB' },
  createToggleText: { fontSize: 13, fontWeight: '700', color: '#fff' },
  createToggleCancelText: { fontSize: 13, fontWeight: '700', color: '#4B5563' },

  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  searchInput: { flex: 1, fontSize: 14, color: '#1F2937', paddingVertical: 0 },
  searchCount: { fontSize: 12, color: '#9CA3AF', marginTop: 6, marginLeft: 4 },

  createCard: {
    padding: 16,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
    gap: 8,
  },
  createHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  createIconChip: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(37,99,235,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  createTitle: { fontSize: 14, fontWeight: '900', color: '#111827' },
  createSub: { fontSize: 11, color: '#9CA3AF' },
  errorAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorAlertText: { fontSize: 12, color: '#B91C1C', flex: 1 },

  label: { fontSize: 12, fontWeight: '600', color: '#4B5563', marginTop: 4 },
  input: {
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#1F2937',
  },
  inputError: { borderColor: '#FCA5A5' },
  hint: { fontSize: 12, marginLeft: 2 },
  passRow: { position: 'relative', justifyContent: 'center' },
  passInput: { paddingRight: 38 },
  eyeBtn: { position: 'absolute', right: 12 },

  roleRow: { flexDirection: 'row', gap: 10, marginTop: 2 },
  roleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
  },
  roleBtnUser: { borderColor: '#60A5FA', backgroundColor: '#EFF6FF' },
  roleBtnAdmin: { borderColor: '#C084FC', backgroundColor: '#FAF5FF' },
  roleText: { fontSize: 12, fontWeight: '700', color: '#6B7280', textTransform: 'capitalize' },

  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#2563EB',
    marginTop: 6,
  },
  submitText: { fontSize: 14, fontWeight: '700', color: '#fff' },

  userCard: {
    padding: 14,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
    gap: 10,
  },
  userTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  userLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#EFF6FF' },
  avatarFallback: { alignItems: 'center', justifyContent: 'center' },
  username: { fontSize: 14, fontWeight: '800', color: '#111827', textTransform: 'capitalize' },
  userSub: { fontSize: 12, color: '#9CA3AF' },
  menuBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#E5EDFB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgesRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  joinedText: { fontSize: 11, color: '#9CA3AF' },

  actionsWrap: { gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#EEF2F8' },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    backgroundColor: '#FFFFFF',
  },
  actionBtnText: { fontSize: 13, fontWeight: '600' },

  emptyCard: {
    alignItems: 'center',
    paddingVertical: 48,
    gap: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  emptyText: { fontSize: 13, color: '#9CA3AF' },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(17,24,39,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    padding: 20,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    gap: 14,
  },
  modalTitle: { fontSize: 15, fontWeight: '900', color: '#111827' },
  modalActions: { flexDirection: 'row', gap: 10 },
  modalCancelBtn: { flex: 1, paddingVertical: 11, borderRadius: 12, backgroundColor: '#F3F4F6', alignItems: 'center' },
  modalCancelText: { fontSize: 13, fontWeight: '700', color: '#4B5563' },
  modalSaveBtn: { flex: 1, paddingVertical: 11, borderRadius: 12, backgroundColor: '#2563EB', alignItems: 'center' },
  modalSaveText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
});
