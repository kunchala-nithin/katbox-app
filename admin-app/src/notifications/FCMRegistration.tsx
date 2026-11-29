import { useEffect } from 'react';
import { PermissionsAndroid, Platform } from 'react-native';
import messaging, { FirebaseMessagingTypes } from '@react-native-firebase/messaging';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import api from '../lib/api';
import { getToken, getUser } from '../lib/authStorage';
import { subscribeAuth } from '../lib/authEvents';

const ADMIN_ALARM_CHANNEL = 'admin_orders_alarm_v3';
const GENERAL_CHANNEL = 'katbox_general_v1';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

const showForegroundNotification = async (message: FirebaseMessagingTypes.RemoteMessage) => {
  const data = message.data || {};
  const isOrderAlarm = data.role === 'admin' || data.screen === 'admin-orders' || String(data.eventType || '').includes('admin_alarm');
  const title = message.notification?.title || String(data.notificationTitle || 'KatBox notification');
  const body = message.notification?.body || String(data.body || 'You have a new update.');
  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: isOrderAlarm ? 'alarm_10s.mp3' : 'default',
      data,
      ...(message.notification?.android?.imageUrl ? { attachments: [{ uri: message.notification.android.imageUrl }] } : {}),
    },
    trigger: { channelId: isOrderAlarm ? ADMIN_ALARM_CHANNEL : GENERAL_CHANNEL },
  });
};

const openNotificationDestination = (message?: FirebaseMessagingTypes.RemoteMessage | null) => {
  const screen = message?.data?.screen;
  if (screen === 'admin-orders' || message?.data?.orderId) {
    router.push('/admin/all-orders' as any);
  }
};

export default function FCMRegistration() {
  useEffect(() => {
    let active = true;
    let unsubscribeRefresh: (() => void) | undefined;
    const register = async () => {
      try {
        if (Platform.OS === 'web') return;
        const token = await getToken();
        const user = await getUser();
        if (!active || !token || user?.isAdmin !== true) return;

        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync(GENERAL_CHANNEL, {
            name: 'KatBox Notifications',
            importance: Notifications.AndroidImportance.HIGH,
            sound: 'default',
            vibrationPattern: [0, 250, 250, 250],
          });
          await Notifications.setNotificationChannelAsync(ADMIN_ALARM_CHANNEL, {
            name: 'KatBox Admin Order Alerts',
            importance: Notifications.AndroidImportance.MAX,
            sound: 'alarm_10s.mp3',
            vibrationPattern: [0, 500, 250, 500],
            lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
          });
          if (Number(Platform.Version) >= 33) {
            await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
          }
        }

        const existingPermission = await Notifications.getPermissionsAsync();
        if (existingPermission.status !== 'granted') await Notifications.requestPermissionsAsync();
        await messaging().requestPermission();
        const fcmToken = await messaging().getToken();
        if (!active || !fcmToken) return;
        await api.post('/api/auth/notification-token', {
          token: fcmToken,
          role: 'admin',
          appId: 'com.katbox.admin',
          platform: Platform.OS,
          deviceId: Constants.deviceId || '',
        });

        if (!unsubscribeRefresh) {
          unsubscribeRefresh = messaging().onTokenRefresh(async (nextToken) => {
            if (!active) return;
            try {
              await api.post('/api/auth/notification-token', {
                token: nextToken,
                role: 'admin',
                appId: 'com.katbox.admin',
                platform: Platform.OS,
                deviceId: Constants.deviceId || '',
              });
            } catch (error) {
              console.warn('[Admin FCM] Token refresh registration failed:', error);
            }
          });
        }
      } catch (error) {
        console.warn('[Admin FCM] Registration failed:', error);
      }
    };

    void register();
    const unsubscribeAuth = subscribeAuth(() => { void register(); });
    const unsubscribeMessage = messaging().onMessage(async (message) => {
      if (active) await showForegroundNotification(message);
    });
    const unsubscribeOpened = messaging().onNotificationOpenedApp(openNotificationDestination);
    void messaging().getInitialNotification().then(openNotificationDestination).catch((error) => {
      console.warn('[Admin FCM] Initial notification lookup failed:', error);
    });

    return () => {
      active = false;
      unsubscribeAuth();
      unsubscribeRefresh?.();
      unsubscribeMessage();
      unsubscribeOpened();
    };
  }, []);

  return null;
}
