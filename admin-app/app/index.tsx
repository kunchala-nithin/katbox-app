import React, { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router } from 'expo-router';
import { getToken, getUser, refreshUser } from '@/src/lib/authStorage';
import { isTokenExpired } from '@/src/lib/jwtUtils';

export default function Index() {
  useEffect(() => {
    let active = true;

    const routeUser = async () => {
      try {
        const token = await getToken();
        if (!token || isTokenExpired(token)) {
          if (active) router.replace('/login' as any);
          return;
        }

        const cached = await getUser();
        if (cached && active) {
          router.replace(
            cached.isAdmin === true
              ? '/admin/all-users' as any
              : '/unauthorized' as any
          );
        }

        const fresh = await refreshUser();
        if (!active) return;

        if (fresh) {
          router.replace(
            fresh.isAdmin === true
              ? '/admin/all-users' as any
              : '/unauthorized' as any
          );
        } else if (!cached) {
          router.replace('/login' as any);
        }
      } catch (error) {
        console.warn('[Admin index] Authentication check failed:', error);
        if (active) router.replace('/login' as any);
      }
    };

    void routeUser();
    return () => { active = false; };
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color="#34D399" size="large" />
    </View>
  );
}
