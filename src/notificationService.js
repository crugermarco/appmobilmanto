import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });
} catch (e) {
  console.log('Error setting notification handler:', e);
}

export async function setupNotificationChannel() {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('alertas-criticas', {
        name: 'Alertas Críticas',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF231F7C',
        sound: 'default',
      });
    }
  } catch (e) {
    console.log('Error setting notification channel:', e);
  }
}

export async function registerForPushNotificationsAsync() {
  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      return;
    }

    await setupNotificationChannel();
  } catch (e) {
    console.log('Notifications not supported in this environment:', e);
  }
}

export async function triggerAlertNotification(title, body) {
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: title || '⚠️ ¡Nueva Alerta!',
        body: body || 'Has recibido una alerta importante.',
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority.MAX,
      },
      trigger: null,
    });
  } catch (e) {
    console.log('Error scheduling notification:', e);
  }
}
