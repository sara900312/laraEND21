import React, { useEffect } from 'react';
import { realtimeNotificationService } from '@/services/realtimeNotificationService';
import { enhancedOrderNotificationService } from '@/services/enhancedOrderNotificationService';

interface NotificationSystemInitializerProps {
  userType?: 'admin' | 'store' | 'customer';
  userId?: string;
  autoInit?: boolean;
}

export const NotificationSystemInitializer: React.FC<NotificationSystemInitializerProps> = ({
  userType,
  userId,
  autoInit = true
}) => {
  useEffect(() => {
    if (!autoInit) return;

    const initializeNotifications = async () => {
      try {
        console.log('🔔 Initializing notification system...');
        
        // Initialize realtime notifications if user type is provided
        if (userType) {
          await realtimeNotificationService.initializeForUser(userType, userId);
          await enhancedOrderNotificationService.initialize(userType, userId);
          console.log(`✅ Notification system initialized for ${userType}${userId ? ` (${userId})` : ''}`);
        } else {
          console.log('⚠️ No user type provided, skipping notification initialization');
        }
      } catch (error) {
        console.error('❌ Failed to initialize notification system:', error);
      }
    };

    initializeNotifications();

    // Cleanup on unmount
    return () => {
      if (userType) {
        realtimeNotificationService.cleanup();
        console.log('🧹 Notification system cleaned up');
      }
    };
  }, [userType, userId, autoInit]);

  // This component doesn't render anything
  return null;
};

export default NotificationSystemInitializer;
