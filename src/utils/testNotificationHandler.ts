// Enhanced test notification handler with browser notifications

export const showTestNotification = async (
  userType: 'admin' | 'store' | 'customer',
  userId?: string,
  soundEnabled: boolean = true
): Promise<boolean> => {
  try {
    // Request notification permission if needed
    if ('Notification' in window && Notification.permission === 'default') {
      const permission = await Notification.requestPermission();
      console.log('🔔 Notification permission:', permission);
    }

    // Create test notification content
    const testTitle = 'إشعار تجريبي';
    const testMessage = `هذا إشعار تجريبي للتأكد من عمل النظام - ${new Date().toLocaleTimeString('ar')}`;
    
    // Show browser notification immediately
    if ('Notification' in window && Notification.permission === 'granted') {
      const browserNotification = new Notification(`🧪 ${testTitle}`, {
        body: testMessage,
        icon: '/favicon.ico',
        badge: '/favicon.ico',
        tag: `test-notification-${Date.now()}`,
        requireInteraction: false,
        vibrate: [200, 100, 200],
        data: {
          type: 'test',
          timestamp: Date.now(),
          userType: userType
        }
      });

      browserNotification.onclick = () => {
        window.focus();
        browserNotification.close();
        console.log('🖱️ Test notification clicked');
      };

      // Auto-close after 6 seconds
      setTimeout(() => {
        browserNotification.close();
      }, 6000);

      console.log('🔔 Browser notification displayed successfully');
    } else {
      console.warn('⚠️ Browser notifications not permitted');
    }

    // Play test sound if enabled
    if (soundEnabled) {
      try {
        // Simple beep sound as base64 data
        const audio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmEfCkCY3PLEeSUFJHfH8N2QQAoUXrTp66hVFApGn+DyvmEfCkCY3PLEeSUFJHfH8N2QQAoUXrTp66hVFApGn+DyvmEfCkCY3PLEeSUFJHfH8N2QQAoUXrTp66hVFApGn+DyvmEfCkCY3PLEeSSFJHfH8N2QQAo=');
        audio.volume = 0.7;
        
        // Play sound with error handling
        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise
            .then(() => {
              console.log('🔊 Test sound played successfully');
            })
            .catch(error => {
              console.log('⚠️ Could not play test sound:', error.message);
            });
        }
      } catch (error) {
        console.log('⚠️ Sound playback error:', error);
      }
    }

    // Show success message in console
    console.log('✅ Test notification triggered successfully');
    
    return true;
  } catch (error) {
    console.error('❌ Error in test notification:', error);
    return false;
  }
};

export default showTestNotification;
