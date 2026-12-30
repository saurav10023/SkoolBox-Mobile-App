// src/admin/UsersTab.jsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Keyboard,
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
import { useAuth } from '@/context/AuthContext';
import Pulse from '@/components/Pulse';
import ConfirmModal from './ConfirmModal';
import { CreatedUserModal } from './ShareModals';
import UserOrdersModal from './UserOrdersModal';

const ActionBtn = ({ icon, label, danger, onClick, disabled }) => (
  <Pressable
    onPress={onClick}
    disabled={disabled}
    accessibilityRole="button"
    style={({ pressed }) => [
      styles.actionBtn,
      danger && styles.actionBtnDanger,
      disabled && styles.disabled,
      pressed && styles.pressed,
    ]}
  >
    {icon}
    <Text style={[styles.actionBtnText, danger && styles.actionBtnTextDanger]}>{label}</Text>
  </Pressable>
);

export default function UsersTab({ showToast, onStatsChange }) {
  const insets = useSafeAreaInsets();
  const { user: currentUser } = useAuth();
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
  const [resetting, setResetting] = useState(false);

  const [ordersModalUser, setOrdersModalUser] = useState(null);
  const [createdUserShare, setCreatedUserShare] = useState(null);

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
  const [roleTarget, setRoleTarget] = useState(null);
  const [resetError, setResetError] = useState('');
  const [loadError, setLoadError] = useState(false);
  const [visibleCount, setVisibleCount] = useState(25);

  const isMobileValid = /^[0-9]{10}$/.test(createData.mobileNumber);
  const isSearching = searchQuery.trim().length > 0;

  const fetchAll = useCallback(async () => {
    try {
      const [usersRes, adminsRes] = await Promise.all([
        API.get('/api/v1/users/admin/users', { params: { limit: 500 } }),
        API.get('/api/v1/users/admin/admins', { params: { limit: 500 } }),
      ]);
      setRegularUsers(usersRes.data.data || []);
      setAdmins(adminsRes.data.data || []);
      setLoadError(false);
    } catch {
      setLoadError(true);
      showToast('Failed to fetch users', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    setVisibleCount(25);
  }, [view, searchQuery]);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults(null);
      setSearching(false);
      return;
    }
    let stale = false;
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
        if (stale) return;
        setSearchResults(res.data.data.users || []);
        setSearchTotal(res.data.data.pagination?.total ?? 0);
      } catch {
        if (stale) return;
        showToast('Search failed', 'error');
        setSearchResults([]);
      } finally {
        if (!stale) setSearching(false);
      }
    }, 400);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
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
      onStatsChange?.();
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

      const user = [...regularUsers, ...admins, ...(searchResults || [])].find(
        u => u._id === userId,
      );
      setSearchResults(prev =>
        prev ? prev.map(u => (u._id === userId ? { ...u, role: newRole } : u)) : prev,
      );
      if (user) {
        const updated = { ...user, role: newRole };
        setRegularUsers(prev => {
          const rest = prev.filter(u => u._id !== userId);
          return newRole === 'admin' ? rest : [updated, ...rest];
        });
        setAdmins(prev => {
          const rest = prev.filter(u => u._id !== userId);
          return newRole === 'admin' ? [updated, ...rest] : rest;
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
      onStatsChange?.();
      showToast('User deleted', 'success');
    } catch {
      showToast('Failed to delete user', 'error');
    } finally {
      setConfirm(null);
    }
  };

  const handleResetPassword = async () => {
    if (resetting) return;
    if (newPassword.length < 6) {
      setResetError('Password must be at least 6 characters');
      return;
    }
    setResetting(true);
    setResetError('');
    try {
      await API.patch(`/api/v1/users/admin/users/${resetModal}/reset-password`, {
        newPassword,
      });
      showToast('Password reset successfully', 'success');
      setResetModal(null);
      setNewPassword('');
      setShowPass(false);
    } catch (err) {
      setResetError(getErrorMessage(err, 'Failed to reset password'));
    } finally {
      setResetting(false);
    }
  };

  const handleCreateUser = async () => {
    const cleanUsername = createData.username.trim().toLowerCase();
    const cleanEmail = createData.email.trim().toLowerCase();
    const plainPassword = createData.password;

    if (!cleanUsername || !plainPassword || !createData.mobileNumber) {
      setCreateError('Username, password and mobile number are required');
      return;
    }
    if (!isMobileValid) {
      setCreateError('Enter a valid 10-digit mobile number');
      return;
    }
    if (plainPassword.length < 6) {
      setCreateError('Password must be at least 6 characters');
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setCreateError('Enter a valid email address');
      return;
    }

    Keyboard.dismiss();
    setCreating(true);
    setCreateError('');
    try {
      const payload = {
        username: cleanUsername,
        password: plainPassword,
        mobileNumber: createData.mobileNumber,
        role: createData.role,
      };
      if (cleanEmail) payload.email = cleanEmail;
      const res = await API.post('/api/v1/users/admin/create-user', payload);
      const newUser = res.data.data;
      if (newUser.role === 'admin') setAdmins(prev => [newUser, ...prev]);
      else setRegularUsers(prev => [newUser, ...prev]);
      onStatsChange?.();
      setSearchQuery('');
      setShowCreateForm(false);
      setCreateData({
        username: '',
        password: '',
        mobileNumber: '',
        email: '',
        role: 'user',
      });
      setView(newUser.role === 'admin' ? 'admins' : 'users');
      setCreatedUserShare({ user: newUser, plainPassword });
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
          <Pulse key={i} style={{ height: 112, borderRadius: 22 }} />
        ))}
      </View>
    );
  }

  if (loadError && regularUsers.length + admins.length === 0) {
    return (
      <View style={styles.errorAlert} accessibilityRole="alert">
        <AlertCircle size={18} color="#DC2626" />
        <Text style={styles.errorAlertText}>Could not load users.</Text>
        <Pressable
          onPress={() => {
            setLoading(true);
            fetchAll();
          }}
          hitSlop={14}
          accessibilityRole="button"
        >
          <Text style={styles.retryText}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  const closeReset = () => {
    if (resetting) return;
    setResetModal(null);
    setNewPassword('');
    setResetError('');
    setShowPass(false);
  };

  const currentList = view === 'users' ? regularUsers : admins;
  const displayList = isSearching ? searchResults || [] : currentList;

  return (
    <View style={styles.sectionGap}>
      {/* Header row */}
      <View style={styles.headerRow}>
        <View style={styles.segTrack} accessibilityRole="tablist">
          {[
            { key: 'users', Icon: Users, text: 'Users', count: regularUsers.length },
            { key: 'admins', Icon: ShieldCheck, text: 'Admins', count: admins.length },
          ].map(({ key, Icon, text, count }) => {
            const active = view === key;
            return (
              <Pressable
                key={key}
                onPress={() => setView(key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={[styles.segBtn, active && styles.segBtnActive]}
              >
                <Icon size={16} color={active ? '#2563EB' : '#6B7280'} />
                <Text style={[styles.segText, active && styles.segTextActive]}>
                  {text} ({count})
                </Text>
              </Pressable>
            );
          })}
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
              <X size={16} color="#374151" />
              <Text style={styles.createToggleCancelText}>Cancel</Text>
            </>
          ) : (
            <>
              <UserPlus size={16} color="#fff" />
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
            placeholder="Search name, email or mobile"
            placeholderTextColor="#9CA3AF"
            style={styles.searchInput}
          />
          {!!searchQuery && (
            <Pressable onPress={() => setSearchQuery('')} hitSlop={14} accessibilityLabel="Clear search">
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
          <View>
            <Text style={styles.createTitle}>Create new user</Text>
            <Text style={styles.createSub}>No OTP required. The account is created directly.</Text>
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
            autoCorrect={false}
            autoComplete="off"
            importantForAutofill="no"
            textContentType="none"
            value={createData.username}
            onChangeText={username => setCreateData(prev => ({ ...prev, username }))}
            style={styles.input}
          />

          <Text style={styles.label}>Mobile number *</Text>
          <TextInput
            keyboardType="phone-pad"
            maxLength={10}
            autoComplete="off"
            importantForAutofill="no"
            textContentType="none"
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
              autoCorrect={false}
              autoComplete="off"
              importantForAutofill="no"
              textContentType="none"
              value={createData.password}
              onChangeText={password => setCreateData(prev => ({ ...prev, password }))}
              style={[styles.input, styles.passInput]}
            />
            <Pressable
              onPress={() => setShowCreatePass(s => !s)}
              accessibilityLabel="Show or hide password"
              style={styles.eyeBtn}
              hitSlop={8}
            >
              {showCreatePass ? (
                <EyeOff size={18} color="#6B7280" />
              ) : (
                <Eye size={18} color="#6B7280" />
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
            autoCorrect={false}
            autoComplete="off"
            importantForAutofill="no"
            textContentType="none"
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
                    active && styles.roleBtnActive,
                  ]}
                >
                  {r === 'admin' ? (
                    <ShieldCheck size={16} color={active ? '#2563EB' : '#6B7280'} />
                  ) : (
                    <Users size={16} color={active ? '#2563EB' : '#6B7280'} />
                  )}
                  <Text
                    style={[
                      styles.roleText,
                      active && { color: '#2563EB' },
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
            <Pulse key={i} style={{ height: 112, borderRadius: 22 }} />
          ))}
        </View>
      ) : displayList.length === 0 ? (
        <View style={styles.emptyCard}>
          {isSearching ? (
            <SearchX size={28} color="#9CA3AF" />
          ) : view === 'admins' ? (
            <ShieldCheck size={28} color="#9CA3AF" />
          ) : (
            <Users size={28} color="#9CA3AF" />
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
          {displayList.slice(0, visibleCount).map(user => {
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
                    accessibilityRole="button"
                    accessibilityLabel={`Actions for ${user.username}`}
                    accessibilityState={{ expanded: menuOpen }}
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
                          user.role === 'admin' ? '#EFF6FF' : '#F1F5F9',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.badgeText,
                        { color: user.role === 'admin' ? '#2563EB' : '#374151' },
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
                      icon={<Receipt size={16} color="#374151" />}
                      label="View orders"
                      onClick={() => {
                        setOrdersModalUser(user);
                        setOpenMenuId(null);
                      }}
                    />
                    <ActionBtn
                      icon={
                        actionId === user._id ? (
                          <ActivityIndicator size="small" color="#2563EB" />
                        ) : (
                          <Ban size={16} color="#374151" />
                        )
                      }
                      label={user.isBlocked ? 'Unblock' : 'Block'}
                      disabled={actionId === user._id}
                      onClick={() => {
                        handleToggleBlock(user._id);
                        setOpenMenuId(null);
                      }}
                    />
                    {user._id !== currentUser?._id && (
                      <ActionBtn
                        icon={
                          toggleAdminId === user._id ? (
                            <ActivityIndicator size="small" color="#2563EB" />
                          ) : user.role === 'admin' ? (
                            <ShieldOff size={16} color="#374151" />
                          ) : (
                            <ShieldCheck size={16} color="#374151" />
                          )
                        }
                        label={user.role === 'admin' ? 'Revoke admin' : 'Make admin'}
                        disabled={toggleAdminId === user._id}
                        onClick={() => {
                          setRoleTarget(user);
                          setOpenMenuId(null);
                        }}
                      />
                    )}
                    <ActionBtn
                      icon={<RefreshCw size={16} color="#374151" />}
                      label="Reset password"
                      onClick={() => {
                        setResetModal(user._id);
                        setOpenMenuId(null);
                      }}
                    />
                    <ActionBtn
                      icon={<Trash2 size={16} color="#DC2626" />}
                      label="Delete user"
                      danger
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
          {displayList.length > visibleCount && (
            <Pressable
              onPress={() => setVisibleCount(c => c + 25)}
              style={({ pressed }) => [styles.loadMoreBtn, pressed && styles.pressed]}
              accessibilityRole="button"
            >
              <Text style={styles.loadMoreText}>
                Show more ({displayList.length - visibleCount} remaining)
              </Text>
            </Pressable>
          )}
        </View>
      )}

      {/* Reset Password Modal */}
      <Modal
        visible={!!resetModal}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={closeReset}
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
                autoCorrect={false}
                autoComplete="off"
                importantForAutofill="no"
                textContentType="none"
                value={newPassword}
                onChangeText={setNewPassword}
                style={[styles.input, styles.passInput]}
              />
              <Pressable
                onPress={() => setShowPass(s => !s)}
              accessibilityLabel="Show or hide password"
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
            {!!resetError && (
              <View style={styles.errorAlert} accessibilityRole="alert">
                <AlertCircle size={16} color="#DC2626" />
                <Text style={styles.errorAlertText}>{resetError}</Text>
              </View>
            )}
            <View style={styles.modalActions}>
              <Pressable
                onPress={closeReset}
                disabled={resetting}
                style={[styles.modalCancelBtn, resetting && styles.disabled]}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={handleResetPassword}
                disabled={resetting}
                style={[styles.modalSaveBtn, resetting && styles.disabled]}
              >
                {resetting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalSaveText}>Reset</Text>
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {confirm && (
        <ConfirmModal
          message="Delete this user permanently?"
          confirmLabel="Delete"
          onConfirm={() => handleDelete(confirm)}
          onCancel={() => setConfirm(null)}
        />
      )}

      {roleTarget && (
        <ConfirmModal
          message={
            roleTarget.role === 'admin'
              ? `Remove admin access from ${roleTarget.username}?`
              : `Give ${roleTarget.username} full admin access?`
          }
          confirmLabel={roleTarget.role === 'admin' ? 'Revoke' : 'Make admin'}
          onConfirm={() => {
            handleToggleAdmin(roleTarget._id);
            setRoleTarget(null);
          }}
          onCancel={() => setRoleTarget(null)}
        />
      )}

      {ordersModalUser && (
        <UserOrdersModal
          user={ordersModalUser}
          onClose={() => setOrdersModalUser(null)}
        />
      )}

      <CreatedUserModal
        visible={!!createdUserShare}
        user={createdUserShare?.user}
        plainPassword={createdUserShare?.plainPassword}
        onClose={() => {
          setCreatedUserShare(null);
          showToast('User created successfully', 'success');
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.8 },
  segTextActive: { color: '#2563EB', fontWeight: '700' },
  roleBtnActive: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' },
  actionBtnDanger: { backgroundColor: '#FEF2F2' },
  actionBtnTextDanger: { color: '#DC2626' },
  retryText: { fontSize: 13, fontWeight: '700', color: '#DC2626' },
  flex1: { flex: 1 },
  sectionGap: { gap: 12 },
  loadMoreBtn: { alignItems: 'center', justifyContent: 'center', minHeight: 44, borderRadius: 999, backgroundColor: '#EFF6FF' },
  loadMoreText: { fontSize: 13, fontWeight: '700', color: '#2563EB' },
  disabled: { opacity: 0.5 },

  headerRow: { gap: 12 },
  segTrack: { flexDirection: 'row', padding: 4, borderRadius: 999, backgroundColor: '#EEF2F7' },
  segBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, borderRadius: 999 },
  segBtnActive: { backgroundColor: '#FFFFFF', shadowColor: '#0F172A', shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  segText: { fontSize: 12, fontWeight: '600', color: '#6B7280' },

  createToggleBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: 999, backgroundColor: '#2563EB' },
  createToggleCancel: { backgroundColor: '#F1F5F9' },
  createToggleText: { fontSize: 13, fontWeight: '700', color: '#fff' },
  createToggleCancelText: { fontSize: 13, fontWeight: '700', color: '#374151' },

  searchWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, minHeight: 48, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EEF2F7' },
  searchInput: { flex: 1, fontSize: 14, color: '#1F2937', paddingVertical: 0 },
  searchCount: { fontSize: 12, color: '#9CA3AF', marginTop: 6, marginLeft: 4 },

  createCard: { padding: 16, borderRadius: 22, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EEF2F7', gap: 8 },
  createTitle: { fontSize: 17, fontWeight: '800', letterSpacing: -0.3, color: '#111827' },
  createSub: { fontSize: 12, color: '#6B7280' },
  errorAlert: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 12, backgroundColor: '#FEF2F2' },
  errorAlertText: { flex: 1, fontSize: 13, fontWeight: '600', color: '#DC2626' },

  label: { fontSize: 12, fontWeight: '600', color: '#374151', marginTop: 4 },
  input: { minHeight: 48, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: '#1F2937' },
  inputError: { borderColor: '#FCA5A5' },
  hint: { fontSize: 12, marginLeft: 2 },
  passRow: { position: 'relative', justifyContent: 'center' },
  passInput: { paddingRight: 44 },
  eyeBtn: { position: 'absolute', right: 14 },

  roleRow: { flexDirection: 'row', gap: 10, marginTop: 2 },
  roleBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, borderRadius: 999, borderWidth: 1, borderColor: '#D1D5DB', backgroundColor: '#FFFFFF' },
  roleText: { fontSize: 12, fontWeight: '700', color: '#6B7280', textTransform: 'capitalize' },

  submitBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 52, borderRadius: 999, backgroundColor: '#2563EB', marginTop: 6 },
  submitText: { fontSize: 14, fontWeight: '700', color: '#fff' },

  userCard: { padding: 14, borderRadius: 22, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EEF2F7', gap: 12 },
  userTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  userLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 52, height: 52, borderRadius: 999, backgroundColor: '#EFF6FF' },
  avatarFallback: { alignItems: 'center', justifyContent: 'center' },
  username: { fontSize: 14, fontWeight: '800', color: '#111827', textTransform: 'capitalize' },
  userSub: { fontSize: 12, color: '#6B7280' },
  menuBtn: { width: 40, height: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F9' },
  badgesRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  joinedText: { fontSize: 11, color: '#9CA3AF' },

  actionsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#EEF2F7' },
  actionBtn: { flexGrow: 1, flexBasis: '45%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, paddingHorizontal: 8, borderRadius: 999, backgroundColor: '#F1F5F9' },
  actionBtnText: { fontSize: 13, fontWeight: '600', color: '#374151' },

  emptyCard: { alignItems: 'center', paddingVertical: 48, gap: 8 },
  emptyText: { fontSize: 13, color: '#6B7280' },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(17,24,39,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: { width: '100%', maxWidth: 360, padding: 20, borderRadius: 28, backgroundColor: '#FFFFFF', gap: 14 },
  modalTitle: { fontSize: 15, fontWeight: '800', color: '#111827' },
  modalActions: { flexDirection: 'row', gap: 10 },
  modalCancelBtn: { flex: 1, minHeight: 48, borderRadius: 999, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  modalCancelText: { fontSize: 13, fontWeight: '700', color: '#374151' },
  modalSaveBtn: { flex: 1, minHeight: 48, borderRadius: 999, backgroundColor: '#2563EB', alignItems: 'center', justifyContent: 'center' },
  modalSaveText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
});