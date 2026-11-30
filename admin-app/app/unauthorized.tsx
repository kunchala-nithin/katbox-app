import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  AppStateStatus,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useClerk } from '@clerk/clerk-expo';
import { getToken, refreshUser, removeToken } from '@/src/lib/authStorage';
import { isTokenExpired } from '@/src/lib/jwtUtils';
import { notifyAuthChanged } from '@/src/lib/authEvents';

const ROLE_POLL_INTERVAL = 2000;

export default function UnauthorizedScreen() {
  const router = useRouter();
  const clerk = useClerk();
  const [checkingRole, setCheckingRole] = useState(false);
  const [busy, setBusy] = useState(false);
  const [lastChecked, setLastChecked] = useState<Date | null>(null);
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollInFlightRef = useRef(false);
  const isMountedRef = useRef(true);
  const isFocusedRef = useRef(false);

  const checkRoleAndNavigate = useCallback(async () => {
    if (pollInFlightRef.current || busy) return;
    pollInFlightRef.current = true;

    try {
      const token = await getToken();
      if (!token || isTokenExpired(token)) {
        await removeToken();
        notifyAuthChanged();
        if (isMountedRef.current) router.replace('/login' as any);
        return;
      }

      const user = await refreshUser();
      if (!isMountedRef.current) return;

      if (user?.isAdmin === true) {
        stopPolling();
        notifyAuthChanged();
        router.replace('/admin/all-users' as any);
        return;
      }

      // refreshUser returns null on transient network/server errors. Keep
      // the cached authenticated session and retry on the next poll.
      setLastChecked(new Date());
    } catch (error) {
      console.warn('[Admin Unauthorized] Role check failed:', error);
    } finally {
      pollInFlightRef.current = false;
    }
  }, [busy, router]);

  const stopPolling = () => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
  };

  useFocusEffect(
    useCallback(() => {
      isFocusedRef.current = true;
      void checkRoleAndNavigate();
      stopPolling();
      pollIntervalRef.current = setInterval(() => {
        void checkRoleAndNavigate();
      }, ROLE_POLL_INTERVAL);

      return () => {
        isFocusedRef.current = false;
        stopPolling();
      };
    }, [checkRoleAndNavigate])
  );

  useEffect(() => {
    isMountedRef.current = true;
    const subscription = AppState.addEventListener(
      'change',
      (state: AppStateStatus) => {
        if (state === 'active' && isFocusedRef.current) {
          void checkRoleAndNavigate();
        }
      }
    );

    return () => {
      isMountedRef.current = false;
      stopPolling();
      subscription.remove();
    };
  }, [checkRoleAndNavigate]);

  const manualRefresh = async () => {
    if (checkingRole || busy) return;
    setCheckingRole(true);

    try {
      const token = await getToken();
      if (!token || isTokenExpired(token)) {
        await removeToken();
        notifyAuthChanged();
        router.replace('/login' as any);
        return;
      }

      const user = await refreshUser();
      if (user?.isAdmin === true) {
        stopPolling();
        notifyAuthChanged();
        router.replace('/admin/all-users' as any);
        return;
      }

      if (!user) {
        Alert.alert(
          'Unable to verify access',
          'KatBox could not reach the server. Your session has been kept. Please try again.'
        );
      } else {
        Alert.alert(
          'Access Status',
          'Your account does not have Admin access yet. Contact an existing KatBox administrator if you believe this is an error.'
        );
      }
    } catch (error) {
      console.warn('[Admin Unauthorized] Manual refresh failed:', error);
      Alert.alert('Error', 'Unable to check your access status. Please try again.');
    } finally {
      if (isMountedRef.current) setCheckingRole(false);
    }
  };

  const leave = async () => {
    if (busy) return;
    stopPolling();
    setBusy(true);

    try {
      await removeToken();
    } catch (error) {
      console.warn('[Admin Unauthorized] Local session cleanup failed:', error);
    }

    notifyAuthChanged();
    router.replace('/login' as any);

    try {
      await clerk.signOut();
    } catch (error) {
      console.warn('[Admin Unauthorized] Clerk sign-out failed:', error);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0F172A" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.brandMark}>
            <Text style={styles.brandLetter}>K</Text>
          </View>
          <View style={styles.brandCopy}>
            <Text style={styles.brandName}>KatBox</Text>
            <Text style={styles.brandSubtitle}>ADMIN CONSOLE</Text>
          </View>
          <View style={styles.adminBadge}>
            <View style={styles.badgeDot} />
            <Text style={styles.badgeText}>ADMIN</Text>
          </View>
        </View>

        <View style={styles.hero}>
          <View style={styles.lockOuter}>
            <View style={styles.lockInner}>
              <Text style={styles.lockIcon}>🔒</Text>
            </View>
            <View style={styles.lockStatusDot} />
          </View>
          <View style={styles.statusBadge}>
            <View style={styles.statusDot} />
            <Text style={styles.statusText}>ACCESS RESTRICTED</Text>
          </View>
          <Text style={styles.title}>
            Welcome to the{'\n'}
            <Text style={styles.titleAccent}>KatBox Admin Console</Text>
          </Text>
          <Text style={styles.description}>
            Your KatBox account is signed in, but it does not currently have permission to access the Admin Console.
          </Text>
          <Text style={styles.autoHint}>
            We automatically check your access every few seconds. If an administrator grants your account access, this screen will redirect you to the dashboard.
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeadingRow}>
            <View style={styles.infoIcon}>
              <Text style={styles.infoIconText}>i</Text>
            </View>
            <View style={styles.cardHeadingCopy}>
              <Text style={styles.cardTitle}>Admin permission required</Text>
              <Text style={styles.cardSubtitle}>Your account is authenticated</Text>
            </View>
          </View>
          <Text style={styles.cardDescription}>
            Admin access is assigned separately by an existing KatBox administrator. Signing in with Google does not automatically provide administrative permissions.
          </Text>
          <View style={styles.divider} />
          <Text style={styles.requirementsTitle}>To access the Admin Console:</Text>
          <View style={styles.requirementRow}>
            <Text style={styles.number}>1</Text>
            <Text style={styles.requirementText}>Use the Google account linked to your KatBox profile.</Text>
          </View>
          <View style={styles.requirementRow}>
            <Text style={styles.number}>2</Text>
            <Text style={styles.requirementText}>Contact an existing KatBox administrator.</Text>
          </View>
          <View style={styles.requirementRow}>
            <Text style={styles.number}>3</Text>
            <Text style={styles.requirementText}>Wait for Admin access to be approved for your account.</Text>
          </View>
        </View>

        <View style={styles.statusCard}>
          <View style={styles.statusCardTop}>
            <View style={styles.liveDot} />
            <Text style={styles.statusCardTitle}>ACCESS MONITORING ACTIVE</Text>
          </View>
          <Text style={styles.monitorText}>
            {lastChecked
              ? `Last checked: ${lastChecked.toLocaleTimeString()}`
              : 'Checking your access status automatically…'}
          </Text>
          <Text style={styles.monitorSubtext}>
            Keep this screen open. You do not need to sign in again when your access is approved.
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.refreshButton, checkingRole && styles.buttonDisabled]}
          onPress={manualRefresh}
          disabled={checkingRole || busy}
          activeOpacity={0.85}
        >
          {checkingRole ? (
            <ActivityIndicator color="#07111F" />
          ) : (
            <Text style={styles.refreshButtonText}>↻  Check access now</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.signOutButton, busy && styles.buttonDisabled]}
          onPress={leave}
          disabled={busy}
          activeOpacity={0.85}
        >
          {busy ? (
            <ActivityIndicator color="#F8FAFC" />
          ) : (
            <Text style={styles.signOutText}>Sign out</Text>
          )}
        </TouchableOpacity>

        <Text style={styles.footer}>KATBOX • HOMEMADE WITH LOVE</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  scrollContent: { paddingHorizontal: 22, paddingTop: 26, paddingBottom: 42 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 34 },
  brandMark: { width: 46, height: 46, borderRadius: 15, backgroundColor: '#34D399', alignItems: 'center', justifyContent: 'center' },
  brandLetter: { color: '#052E25', fontSize: 25, fontWeight: '900' },
  brandCopy: { marginLeft: 12, flex: 1 },
  brandName: { color: '#F8FAFC', fontSize: 21, fontWeight: '900', letterSpacing: 0.5 },
  brandSubtitle: { color: '#34D399', fontSize: 9, fontWeight: '900', letterSpacing: 2.2, marginTop: 3 },
  adminBadge: { flexDirection: 'row', alignItems: 'center', borderRadius: 20, borderWidth: 1, borderColor: 'rgba(52,211,153,0.3)', backgroundColor: 'rgba(52,211,153,0.08)', paddingHorizontal: 11, paddingVertical: 7 },
  badgeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#34D399', marginRight: 7 },
  badgeText: { color: '#6EE7B7', fontSize: 9, fontWeight: '900', letterSpacing: 1.4 },
  hero: { alignItems: 'center', paddingHorizontal: 4, marginBottom: 27 },
  lockOuter: { width: 104, height: 104, borderRadius: 34, backgroundColor: 'rgba(248,113,113,0.08)', borderWidth: 1, borderColor: 'rgba(248,113,113,0.2)', alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  lockInner: { width: 76, height: 76, borderRadius: 25, backgroundColor: '#1E293B', alignItems: 'center', justifyContent: 'center' },
  lockIcon: { fontSize: 34 },
  lockStatusDot: { position: 'absolute', right: 2, bottom: 5, width: 17, height: 17, borderRadius: 9, backgroundColor: '#F87171', borderWidth: 3, borderColor: '#0F172A' },
  statusBadge: { flexDirection: 'row', alignItems: 'center', borderRadius: 20, backgroundColor: 'rgba(248,113,113,0.1)', paddingHorizontal: 12, paddingVertical: 7, marginBottom: 17 },
  statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#F87171', marginRight: 8 },
  statusText: { color: '#FCA5A5', fontSize: 9, fontWeight: '900', letterSpacing: 1.5 },
  title: { color: '#F8FAFC', fontSize: 25, fontWeight: '900', textAlign: 'center', lineHeight: 34 },
  titleAccent: { color: '#6EE7B7' },
  description: { color: '#CBD5E1', fontSize: 14, lineHeight: 22, textAlign: 'center', marginTop: 13, maxWidth: 340 },
  autoHint: { color: '#94A3B8', fontSize: 12, lineHeight: 19, textAlign: 'center', marginTop: 12, maxWidth: 340 },
  card: { backgroundColor: '#172235', borderRadius: 21, borderWidth: 1, borderColor: 'rgba(148,163,184,0.15)', padding: 19, marginBottom: 15 },
  cardHeadingRow: { flexDirection: 'row', alignItems: 'center' },
  infoIcon: { width: 35, height: 35, borderRadius: 12, backgroundColor: 'rgba(96,165,250,0.12)', alignItems: 'center', justifyContent: 'center' },
  infoIconText: { color: '#93C5FD', fontSize: 19, fontWeight: '900' },
  cardHeadingCopy: { marginLeft: 11, flex: 1 },
  cardTitle: { color: '#F8FAFC', fontSize: 15, fontWeight: '800' },
  cardSubtitle: { color: '#94A3B8', fontSize: 11, marginTop: 3 },
  cardDescription: { color: '#AAB8CA', fontSize: 12, lineHeight: 19, marginTop: 16 },
  divider: { height: 1, backgroundColor: 'rgba(148,163,184,0.13)', marginVertical: 17 },
  requirementsTitle: { color: '#E2E8F0', fontSize: 12, fontWeight: '800', marginBottom: 13 },
  requirementRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12 },
  number: { width: 23, height: 23, borderRadius: 8, overflow: 'hidden', textAlign: 'center', textAlignVertical: 'center', color: '#6EE7B7', backgroundColor: 'rgba(52,211,153,0.1)', fontSize: 11, fontWeight: '900', paddingTop: 4 },
  requirementText: { flex: 1, color: '#AAB8CA', fontSize: 12, lineHeight: 19, marginLeft: 10 },
  statusCard: { backgroundColor: 'rgba(52,211,153,0.055)', borderRadius: 17, borderWidth: 1, borderColor: 'rgba(52,211,153,0.17)', padding: 16, marginBottom: 20 },
  statusCardTop: { flexDirection: 'row', alignItems: 'center' },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#34D399', marginRight: 8 },
  statusCardTitle: { color: '#6EE7B7', fontSize: 9, fontWeight: '900', letterSpacing: 1.4 },
  monitorText: { color: '#E2E8F0', fontSize: 12, fontWeight: '700', marginTop: 11 },
  monitorSubtext: { color: '#94A3B8', fontSize: 11, lineHeight: 17, marginTop: 5 },
  refreshButton: { height: 53, borderRadius: 15, backgroundColor: '#34D399', alignItems: 'center', justifyContent: 'center' },
  refreshButtonText: { color: '#052E25', fontSize: 14, fontWeight: '900' },
  signOutButton: { height: 51, borderRadius: 15, borderWidth: 1, borderColor: 'rgba(148,163,184,0.22)', alignItems: 'center', justifyContent: 'center', marginTop: 11 },
  signOutText: { color: '#E2E8F0', fontSize: 13, fontWeight: '800' },
  buttonDisabled: { opacity: 0.6 },
  footer: { color: '#475569', textAlign: 'center', fontSize: 9, fontWeight: '800', letterSpacing: 1.8, marginTop: 29 },
});
