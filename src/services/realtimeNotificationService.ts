import { supabase } from '@/integrations/supabase/client';
import { RealtimeChannel } from '@supabase/supabase-js';

interface NotificationData {
  id: string;
  recipient_type: 'admin' | 'store' | 'customer';
  recipient_id: string | null;
  title: string;
  message: string;
  order_id?: string | null;
  is_read: boolean;
  created_at: string;
}

export type NotificationType = 
  | 'new_order'
  | 'order_assigned'
  | 'store_rejected'
  | 'store_confirmed'
  | 'order_delivered'
  | 'order_returned'
  | 'division_completed'
  | 'system_alert';

interface NotificationSound {
  new_order: string;
  order_assigned: string;
  store_rejected: string;
  store_confirmed: string;
  order_delivered: string;
  order_returned: string;
  division_completed: string;
  system_alert: string;
}

interface NotificationIcon {
  new_order: string;
  order_assigned: string;
  store_rejected: string;
  store_confirmed: string;
  order_delivered: string;
  order_returned: string;
  division_completed: string;
  system_alert: string;
}

const NOTIFICATION_SOUNDS: NotificationSound = {
  new_order: '/sounds/new-order.mp3',
  order_assigned: '/sounds/order-assigned.mp3',
  store_rejected: '/sounds/store-rejected.mp3',
  store_confirmed: '/sounds/store-confirmed.mp3',
  order_delivered: '/sounds/order-delivered.mp3',
  order_returned: '/sounds/order-returned.mp3',
  division_completed: '/sounds/division-completed.mp3',
  system_alert: '/sounds/system-alert.mp3',
};

const NOTIFICATION_ICONS: NotificationIcon = {
  new_order: '🆕',
  order_assigned: '📋',
  store_rejected: '❌',
  store_confirmed: '✅',
  order_delivered: '🚚',
  order_returned: '↩️',
  division_completed: '🎯',
  system_alert: '⚠️',
};

export class RealtimeNotificationService {
  private channels: Map<string, RealtimeChannel> = new Map();
  private callbacks: Map<string, ((notification: NotificationData) => void)[]> = new Map();
  private isInitialized = false;

  constructor() {
    this.initializeAudioFiles();
  }

  private async initializeAudioFiles() {
    // Pre-load audio files for better performance
    const audioPromises = Object.values(NOTIFICATION_SOUNDS).map(soundPath => {
      return new Promise<void>((resolve) => {
        const audio = new Audio(soundPath);
        audio.preload = 'auto';
        audio.addEventListener('canplaythrough', () => resolve(), { once: true });
        audio.addEventListener('error', () => resolve(), { once: true });
      });
    });

    try {
      await Promise.all(audioPromises);
      console.log('🔊 Audio files preloaded successfully');
    } catch (error) {
      console.warn('⚠️ Some audio files failed to preload:', error);
    }
  }

  /**
   * Initialize realtime subscriptions for a user
   */
  public async initializeForUser(
    userType: 'admin' | 'store' | 'customer',
    userId?: string
  ): Promise<void> {
    if (this.isInitialized) {
      console.log('🔔 Realtime notifications already initialized');
      return;
    }

    try {
      // Subscribe to notifications based on user type
      if (userType === 'admin') {
        await this.subscribeToAdminNotifications();
      } else if (userType === 'store' && userId) {
        await this.subscribeToStoreNotifications(userId);
      } else if (userType === 'customer' && userId) {
        await this.subscribeToCustomerNotifications(userId);
      }

      // Subscribe to global system notifications
      await this.subscribeToSystemNotifications();

      this.isInitialized = true;
      console.log(`🔔 Realtime notifications initialized for ${userType}${userId ? ` (${userId})` : ''}`);
    } catch (error) {
      console.error('❌ Failed to initialize realtime notifications:', error);
    }
  }

  /**
   * Subscribe to admin notifications
   */
  private async subscribeToAdminNotifications(): Promise<void> {
    const channelKey = 'admin-notifications';
    
    if (this.channels.has(channelKey)) {
      return;
    }

    const channel = supabase
      .channel(channelKey)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: 'recipient_type=eq.admin'
        },
        (payload) => {
          console.log('🔔 New admin notification:', payload);
          this.handleNotification(payload.new as NotificationData, 'admin');
        }
      )
      .subscribe();

    this.channels.set(channelKey, channel);
  }

  /**
   * Subscribe to store notifications
   */
  private async subscribeToStoreNotifications(storeId: string): Promise<void> {
    const channelKey = `store-notifications-${storeId}`;
    
    if (this.channels.has(channelKey)) {
      return;
    }

    const channel = supabase
      .channel(channelKey)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_type=eq.store.and.recipient_id=eq.${storeId}`
        },
        (payload) => {
          console.log('🔔 New store notification:', payload);
          this.handleNotification(payload.new as NotificationData, 'store');
        }
      )
      .subscribe();

    this.channels.set(channelKey, channel);
  }

  /**
   * Subscribe to customer notifications
   */
  private async subscribeToCustomerNotifications(customerPhone: string): Promise<void> {
    const channelKey = `customer-notifications-${customerPhone}`;
    
    if (this.channels.has(channelKey)) {
      return;
    }

    const channel = supabase
      .channel(channelKey)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_type=eq.customer.and.recipient_id=eq.${customerPhone}`
        },
        (payload) => {
          console.log('🔔 New customer notification:', payload);
          this.handleNotification(payload.new as NotificationData, 'customer');
        }
      )
      .subscribe();

    this.channels.set(channelKey, channel);
  }

  /**
   * Subscribe to system notifications
   */
  private async subscribeToSystemNotifications(): Promise<void> {
    const channelKey = 'system-notifications';
    
    if (this.channels.has(channelKey)) {
      return;
    }

    const channel = supabase
      .channel(channelKey)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: 'recipient_type=eq.system'
        },
        (payload) => {
          console.log('🔔 New system notification:', payload);
          this.handleNotification(payload.new as NotificationData, 'system');
        }
      )
      .subscribe();

    this.channels.set(channelKey, channel);
  }

  /**
   * Handle incoming notification
   */
  private handleNotification(notification: NotificationData, userType: string): void {
    // Determine notification type based on message content
    const notificationType = this.determineNotificationType(notification.title, notification.message);
    
    // Play notification sound
    this.playNotificationSound(notificationType);
    
    // Show browser notification
    this.showBrowserNotification(notification, notificationType);
    
    // Trigger callbacks
    this.triggerCallbacks(userType, notification);
  }

  /**
   * Determine notification type from title and message
   */
  private determineNotificationType(title: string, message: string): NotificationType {
    if (title.includes('طلب جديد') || message.includes('طلب جديد')) {
      return 'new_order';
    }
    if (title.includes('تم تخصيص') || message.includes('تم تخصيص')) {
      return 'order_assigned';
    }
    if (title.includes('رفض') || message.includes('رفض') || message.includes('غير متوفر')) {
      return 'store_rejected';
    }
    if (title.includes('متوفر') || message.includes('متوفر') || title.includes('تأكيد')) {
      return 'store_confirmed';
    }
    if (title.includes('تم التسليم') || message.includes('تم التسليم')) {
      return 'order_delivered';
    }
    if (title.includes('مسترجع') || message.includes('مسترجع')) {
      return 'order_returned';
    }
    if (title.includes('جاهز للتسليم') || message.includes('جاهز للتسليم')) {
      return 'division_completed';
    }
    return 'system_alert';
  }

  /**
   * Play notification sound
   */
  private async playNotificationSound(type: NotificationType): Promise<void> {
    try {
      const soundPath = NOTIFICATION_SOUNDS[type];
      const audio = new Audio(soundPath);
      audio.volume = 0.7;
      await audio.play();
      console.log(`🔊 Played sound for ${type}`);
    } catch (error) {
      console.warn(`⚠️ Could not play sound for ${type}:`, error);
      // Fallback to default system sound
      try {
        const fallbackAudio = new Audio('/sounds/default-notification.mp3');
        fallbackAudio.volume = 0.5;
        await fallbackAudio.play();
      } catch (fallbackError) {
        console.warn('⚠️ Could not play fallback sound');
      }
    }
  }

  /**
   * Show browser notification
   */
  private showBrowserNotification(notification: NotificationData, type: NotificationType): void {
    if (!('Notification' in window) || Notification.permission !== 'granted') {
      return;
    }

    const icon = NOTIFICATION_ICONS[type];
    const browserNotification = new Notification(`${icon} ${notification.title}`, {
      body: notification.message,
      icon: '/favicon.ico',
      badge: '/favicon.ico',
      tag: notification.order_id ? `order-${notification.order_id}` : notification.id,
      requireInteraction: true,
      data: {
        notificationId: notification.id,
        orderId: notification.order_id,
        type: type
      }
    });

    browserNotification.onclick = () => {
      window.focus();
      // Navigate to order if order_id exists
      if (notification.order_id) {
        window.location.href = `/order/${notification.order_id}`;
      }
      browserNotification.close();
    };

    // Auto-close after 8 seconds
    setTimeout(() => {
      browserNotification.close();
    }, 8000);
  }

  /**
   * Trigger registered callbacks
   */
  private triggerCallbacks(userType: string, notification: NotificationData): void {
    const callbacks = this.callbacks.get(userType) || [];
    callbacks.forEach(callback => {
      try {
        callback(notification);
      } catch (error) {
        console.error('❌ Error in notification callback:', error);
      }
    });
  }

  /**
   * Register callback for notifications
   */
  public onNotification(userType: string, callback: (notification: NotificationData) => void): void {
    if (!this.callbacks.has(userType)) {
      this.callbacks.set(userType, []);
    }
    this.callbacks.get(userType)!.push(callback);
  }

  /**
   * Remove callback
   */
  public removeCallback(userType: string, callback: (notification: NotificationData) => void): void {
    const callbacks = this.callbacks.get(userType);
    if (callbacks) {
      const index = callbacks.indexOf(callback);
      if (index > -1) {
        callbacks.splice(index, 1);
      }
    }
  }

  /**
   * Get unread notifications count
   */
  public async getUnreadCount(userType: 'admin' | 'store' | 'customer', userId?: string): Promise<number> {
    try {
      let query = supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('recipient_type', userType)
        .eq('is_read', false);

      if (userId && userType !== 'admin') {
        query = query.eq('recipient_id', userId);
      }

      const { count, error } = await query;

      if (error) {
        console.error('❌ Error getting unread count:', error);
        return 0;
      }

      return count || 0;
    } catch (error) {
      console.error('❌ Exception getting unread count:', error);
      return 0;
    }
  }

  /**
   * Mark notification as read
   */
  public async markAsRead(notificationId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notificationId);

      if (error) {
        console.error('❌ Error marking notification as read:', error);
        return false;
      }

      return true;
    } catch (error) {
      console.error('❌ Exception marking notification as read:', error);
      return false;
    }
  }

  /**
   * Get notification history
   */
  public async getNotificationHistory(
    userType: 'admin' | 'store' | 'customer',
    userId?: string,
    limit: number = 50
  ): Promise<NotificationData[]> {
    try {
      let query = supabase
        .from('notifications')
        .select('*')
        .eq('recipient_type', userType)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (userId && userType !== 'admin') {
        query = query.eq('recipient_id', userId);
      }

      const { data, error } = await query;

      if (error) {
        console.error('❌ Error getting notification history:', error);
        return [];
      }

      return data || [];
    } catch (error) {
      console.error('❌ Exception getting notification history:', error);
      return [];
    }
  }

  /**
   * Request notification permission
   */
  public async requestNotificationPermission(): Promise<NotificationPermission> {
    if (!('Notification' in window)) {
      console.warn('⚠️ Browser does not support notifications');
      return 'denied';
    }

    if (Notification.permission === 'default') {
      const permission = await Notification.requestPermission();
      console.log(`🔔 Notification permission: ${permission}`);
      return permission;
    }

    return Notification.permission;
  }

  /**
   * Cleanup and unsubscribe from all channels
   */
  public cleanup(): void {
    this.channels.forEach((channel, key) => {
      console.log(`🧹 Unsubscribing from ${key}`);
      supabase.removeChannel(channel);
    });
    this.channels.clear();
    this.callbacks.clear();
    this.isInitialized = false;
  }

  /**
   * Test notification system
   */
  public async testNotification(userType: 'admin' | 'store' | 'customer', userId?: string): Promise<boolean> {
    try {
      const testNotification = {
        recipient_type: userType,
        recipient_id: userId || null,
        title: 'إشعار تجريبي',
        message: `هذا إشعار تجريبي للتأكد من عمل النظام - ${new Date().toLocaleTimeString('ar')}`,
        order_id: null,
        is_read: false
      };

      const { error } = await supabase
        .from('notifications')
        .insert(testNotification);

      if (error) {
        console.error('❌ Error creating test notification:', error);
        return false;
      }

      console.log('✅ Test notification created successfully');
      return true;
    } catch (error) {
      console.error('❌ Exception creating test notification:', error);
      return false;
    }
  }
}

// Export singleton instance
export const realtimeNotificationService = new RealtimeNotificationService();
