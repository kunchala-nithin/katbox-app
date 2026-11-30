import React from 'react';
import { Stack } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { ClerkProvider } from '@clerk/clerk-expo';
import FCMRegistration from '@/src/notifications/FCMRegistration';

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;

const tokenCache = {
  getToken: async (key: string) => {
    try {
      return await SecureStore.getItemAsync(`katbox_admin_clerk_${key}`);
    } catch {
      return null;
    }
  },
  saveToken: async (key: string, value: string) => {
    try {
      await SecureStore.setItemAsync(`katbox_admin_clerk_${key}`, value);
    } catch (error) {
      console.warn('Clerk token storage failed:', error);
    }
  },
};

export default function RootLayout() {
  if (!publishableKey) {
    throw new Error(
      'Missing EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY. Add the Clerk publishable key to the Admin app environment.'
    );
  }

  return (
    <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
      <FCMRegistration />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: '#0F172A' },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
        <Stack.Screen name="oauth-callback" />
        <Stack.Screen name="unauthorized" />
        <Stack.Screen name="admin" />
      </Stack>
    </ClerkProvider>
  );
}
